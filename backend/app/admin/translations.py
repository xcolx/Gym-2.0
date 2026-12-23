"""
The translations of the exercise catalog (V17__add_reference_data_translations.sql): the names of the equipment, muscle
groups and muscles, and the names, descriptions and aliases of the verified exercises, in the languages of
TRANSLATED_LANGUAGES. English is the row itself, a missing translation shows the English text.

The admins translate
- on the create and edit pages of the English rows (TranslationFieldsMixin),
- on the Translations page (TranslationsView), a table per kind with the missing and outdated ones, or with a CSV file of
  the missing translations that the page downloads with the English texts in place and uploads again,
- in the tables themselves (the Translations menu).

An exercise translation is outdated when the exercise changed after it was translated (exercise.updated_at later than
the translation's). Saving a translation, or confirming that it's still correct, updates both (app.admin.base), so the
apps receive the exercise again with their next sync.
"""

from __future__ import annotations

import csv
import io
import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, ClassVar

from anyio import to_thread
from sqladmin import BaseView, action, expose
from sqladmin._types import _UNSET, MODEL_ATTR, UnsetAny
from sqladmin.filters import StaticValuesFilter
from sqlalchemy import ColumnElement, Select, and_, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session
from starlette.datastructures import UploadFile
from starlette.requests import Request
from starlette.responses import RedirectResponse, Response
from wtforms import Form, SelectField, StringField, TextAreaField
from wtforms.validators import Length, Optional

from app.admin.base import AdminView, StringListField, ValueFilter, admin_session_maker, link_to, truncate
from app.db.models import (
    Equipment,
    EquipmentTranslation,
    Exercise,
    ExerciseTranslation,
    Muscle,
    MuscleGroup,
    MuscleGroupTranslation,
    MuscleTranslation,
)
from app.i18n import TRANSLATED_LANGUAGES, language_name

# The limits of the API for the English texts (app.schemas.exercises)
MAX_DESCRIPTION_LENGTH = 1000
MAX_ALIASES = 20
MAX_ALIAS_LENGTH = 50

LANGUAGE_CHOICES = [(language, language_name(language)) for language in TRANSLATED_LANGUAGES]

# The columns of the CSV file, type is the key of a Kind
CSV_COLUMNS = ["type", "id", "name", "description", "aliases"]

SHOW_OPTIONS = {"missing": "Missing", "outdated": "Outdated", "all": "All"}


@dataclass(frozen=True)
class Kind:
    """What can be translated: the English table, its translations and their texts."""
    # In the URLs of the page and the type column of the CSV file
    key: str
    label: str
    # The admin view of the English rows
    identity: str
    model: Any
    translation_model: Any
    foreign_key: str
    name_length: int
    # Like the English names: the apps tell equipment, muscle groups and muscles apart by their names
    unique_names: bool
    # Exercises also have a description and aliases, and their translations can be outdated
    with_details: bool

    @property
    def table_identity(self) -> str:
        """The admin view of the translations, e.g. "muscle-group-translation"."""
        return re.sub(r"(?<!^)(?=[A-Z])", "-", self.translation_model.__name__).lower()

    @property
    def translation_id(self) -> Any:
        """The column of the translations that references the English row."""
        return getattr(self.translation_model, self.foreign_key)

    @property
    def scope(self) -> list[ColumnElement[bool]]:
        """The English rows that are translated: all of them, of the exercises only the verified ones every user sees."""
        if self.model is Exercise:
            return [Exercise.verified.is_(True), Exercise.deleted_at.is_(None)]
        return []

    def joined(self, language: str) -> ColumnElement[bool]:
        return and_(self.translation_id == self.model.id, self.translation_model.language == language)


KINDS: dict[str, Kind] = {
    kind.key: kind
    for kind in (
        Kind("equipment", "Equipment", "equipment", Equipment, EquipmentTranslation, "equipment_id", 20, True, False),
        Kind("muscle_group", "Muscle groups", "muscle-group", MuscleGroup, MuscleGroupTranslation, "muscle_group_id", 20, True, False),
        Kind("muscle", "Muscles", "muscle", Muscle, MuscleTranslation, "muscle_id", 25, True, False),
        Kind("exercise", "Exercises", "exercise", Exercise, ExerciseTranslation, "exercise_id", 50, False, True),
    )
}


def parse_aliases(text: str) -> list[str]:
    """Comma separated aliases without whitespace around them, empty values and duplicates (regardless of case)."""
    aliases: list[str] = []
    for part in text.split(","):
        alias = part.strip()
        if alias and alias.casefold() not in (existing.casefold() for existing in aliases):
            aliases.append(alias)
    return aliases


def _aliases_error(aliases: list[str]) -> str | None:
    if len(aliases) > MAX_ALIASES:
        return f"At most {MAX_ALIASES} aliases."
    too_long = [alias for alias in aliases if len(alias) > MAX_ALIAS_LENGTH]
    if too_long:
        return f"An alias can be at most {MAX_ALIAS_LENGTH} characters long: {', '.join(too_long)}"
    return None


# Progress

@dataclass(frozen=True)
class Progress:
    kind: Kind
    total: int
    translated: int
    outdated: int

    @property
    def missing(self) -> int:
        return self.total - self.translated

    @property
    def percent(self) -> int:
        # Rounded down, so 100 means everything is translated
        return self.translated * 100 // self.total if self.total else 100


def progress(session: Session, language: str) -> list[Progress]:
    """How many of the English rows of every kind are translated into the language, and how many of them are outdated."""
    result = []
    for kind in KINDS.values():
        total, translated = session.execute(
            select(func.count(), func.count(kind.translation_id))
            .select_from(kind.model).outerjoin(kind.translation_model, kind.joined(language)).where(*kind.scope)
        ).one()
        outdated = 0
        if kind.with_details:
            outdated = session.scalar(
                select(func.count()).select_from(Exercise).join(ExerciseTranslation, kind.joined(language))
                .where(*kind.scope, Exercise.updated_at > ExerciseTranslation.updated_at)
            ) or 0
        result.append(Progress(kind, total, translated, outdated))
    return result


def missing_counts(session: Session) -> dict[str, int]:
    """The number of missing translations per language, for the dashboard."""
    return {
        language: sum(item.missing for item in progress(session, language)) for language in TRANSLATED_LANGUAGES
    }


# The rows of the page

@dataclass
class Row:
    english: Any
    translation: Any | None
    outdated: bool
    # The values sent with a save that failed, shown again instead of the stored ones
    sent: dict[str, str] | None = None
    error: str | None = None

    def value(self, name: str) -> str:
        if self.sent is not None:
            return self.sent.get(name, "")
        if self.translation is None:
            return ""
        value = getattr(self.translation, name)
        if isinstance(value, list):
            return ", ".join(value)
        return value or ""


def load_rows(session: Session, kind: Kind, language: str, show: str) -> list[Row]:
    """The English rows of the kind with their translation into the language, by name."""
    translation_model = kind.translation_model
    statement: Select = (
        select(kind.model, translation_model)
        .outerjoin(translation_model, kind.joined(language))
        .where(*kind.scope)
        .order_by(kind.model.name, kind.model.id)
    )
    if show == "missing":
        statement = statement.where(kind.translation_id.is_(None))
    elif show == "outdated":
        if not kind.with_details:
            return []
        statement = statement.where(Exercise.updated_at > ExerciseTranslation.updated_at)
    rows = []
    for english, translation in session.execute(statement).all():
        outdated = (
            kind.with_details and translation is not None and english.updated_at is not None
            and english.updated_at > translation.updated_at
        )
        rows.append(Row(english, translation, outdated))
    return rows


# Saving

@dataclass
class TranslationInput:
    """The texts sent for one English row, from the page or a line of the CSV file."""
    kind: Kind
    id: int
    name: str
    description: str = ""
    aliases: str = ""
    # The admin confirmed that the outdated translation is still correct
    confirm: bool = False


@dataclass
class Outcome:
    saved: int = 0
    removed: int = 0
    confirmed: int = 0
    skipped: int = 0
    errors: list[str] = field(default_factory=list)
    # The error of every row, by (kind key, id), shown in the table of the page
    row_errors: dict[tuple[str, int], str] = field(default_factory=dict)

    def message(self) -> str:
        parts = [
            f"{count} {label}" for count, label in (
                (self.saved, "saved"), (self.removed, "removed"), (self.confirmed, "confirmed as still correct"),
                (self.skipped, "skipped because they aren't translated"),
            ) if count
        ]
        return f"Translations: {', '.join(parts)}." if parts else "Nothing changed."


def save_translations(
    session: Session, language: str, inputs: list[TranslationInput], *, from_file: bool = False,
    keep_english: bool = False,
) -> Outcome:
    """
    Saves the translations into the language at once, or none of them if one is invalid. Only the changed ones are
    written, so the others keep their updated_at.

    On the page an empty name removes the translation. In a file, which has the English texts in place, a line with an
    empty name or every text as in English isn't translated yet and is skipped (unless keep_english, for names that are
    the same in the language), a description or aliases left as in English are not saved.
    """
    outcome = Outcome()
    if language not in TRANSLATED_LANGUAGES:
        outcome.errors.append(f"There are no translations into {language!r}.")
        return outcome

    for kind in KINDS.values():
        entries = [entry for entry in inputs if entry.kind is kind]
        if not entries:
            continue
        translation_model = kind.translation_model
        ids = {entry.id for entry in entries}
        english = {row.id: row for row in session.scalars(select(kind.model).where(kind.model.id.in_(ids)))}
        existing = {
            getattr(translation, kind.foreign_key): translation
            for translation in session.scalars(
                select(translation_model).where(kind.translation_id.in_(ids), translation_model.language == language)
            )
        }
        # Who has which name, kept up to date while the entries are checked
        owners: dict[str, int] = {}
        if kind.unique_names:
            owners = dict(session.execute(
                select(translation_model.name, kind.translation_id).where(translation_model.language == language)
            ).all())

        for entry in entries:
            def fail(message: str, entry: TranslationInput = entry, kind: Kind = kind) -> None:
                outcome.errors.append(f"{kind.label} {entry.id}: {message}")
                outcome.row_errors[(kind.key, entry.id)] = message

            source = english.get(entry.id)
            if source is None:
                fail("doesn't exist.")
                continue
            translation = existing.get(entry.id)
            name = entry.name.strip()
            values: dict[str, Any] = {"name": name}
            if kind.with_details:
                description = entry.description.strip() or None
                aliases = parse_aliases(entry.aliases)
                if from_file:
                    if description == (source.description or "").strip():
                        description = None
                    if [alias.casefold() for alias in aliases] == [alias.casefold() for alias in source.aliases]:
                        aliases = []
                values |= {"description": description, "aliases": aliases}

            untranslated = name == source.name and not values.get("description") and not values.get("aliases")
            if not name or (from_file and untranslated and not keep_english):
                if from_file:
                    outcome.skipped += 1
                elif translation is not None:
                    session.delete(translation)
                    owners.pop(translation.name, None)
                    outcome.removed += 1
                continue

            if len(name) > kind.name_length:
                fail(f"The name can be at most {kind.name_length} characters long.")
                continue
            if kind.with_details:
                if values["description"] and len(values["description"]) > MAX_DESCRIPTION_LENGTH:
                    fail(f"The description can be at most {MAX_DESCRIPTION_LENGTH} characters long.")
                    continue
                if error := _aliases_error(values["aliases"]):
                    fail(error)
                    continue
            if kind.unique_names:
                owner = owners.get(name)
                if owner is not None and owner != entry.id:
                    fail(f'"{name}" is already the {language_name(language)} name of {kind.label.lower()} {owner}.')
                    continue
                if translation is not None and owners.get(translation.name) == entry.id:
                    del owners[translation.name]
                owners[name] = entry.id

            if translation is None:
                session.add(translation_model(**{kind.foreign_key: entry.id}, language=language, **values))
                outcome.saved += 1
            elif any(getattr(translation, key) != value for key, value in values.items()):
                for key, value in values.items():
                    setattr(translation, key, value)
                outcome.saved += 1
            elif entry.confirm and kind.with_details:
                # Changes updated_at, which marks the translation as current (app.admin.base)
                translation.updated_at = func.now()
                outcome.confirmed += 1

    if outcome.errors:
        session.rollback()
        return outcome
    try:
        session.flush()
    except IntegrityError as exc:
        session.rollback()
        outcome.errors.append(f"The database refused the translations: {exc.orig}")
    return outcome


# The CSV file

def missing_csv(session: Session, language: str) -> str:
    """
    The missing translations into the language of every kind with the English texts in place, to be replaced. Starts
    with a byte order mark, so that Excel reads it as UTF-8.
    """
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(CSV_COLUMNS)
    for kind in KINDS.values():
        for row in load_rows(session, kind, language, "missing"):
            english = row.english
            if kind.with_details:
                writer.writerow([kind.key, english.id, english.name, english.description or "", ", ".join(english.aliases)])
            else:
                writer.writerow([kind.key, english.id, english.name, "", ""])
    return "﻿" + output.getvalue()


def parse_csv(content: bytes) -> tuple[list[TranslationInput], list[str]]:
    """The lines of an uploaded file. Accepts commas, semicolons (Excel in German) and tabs as separators."""
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        return [], ["The file isn't UTF-8 text. Save it as \"CSV UTF-8\"."]
    try:
        # Only the separator: the header has no quotes, so the sniffed dialect doesn't know that "" is an escaped quote
        delimiter = csv.Sniffer().sniff(text.split("\n", 1)[0], delimiters=",;\t").delimiter
    except csv.Error:
        delimiter = ","
    reader = csv.DictReader(io.StringIO(text, newline=""), dialect=csv.excel, delimiter=delimiter)
    columns = {column.strip() for column in reader.fieldnames or []}
    if not {"type", "id", "name"} <= columns:
        return [], [f"The file needs the columns {', '.join(CSV_COLUMNS)} (description and aliases only for exercises)."]

    inputs: list[TranslationInput] = []
    errors: list[str] = []
    seen: set[tuple[str, int]] = set()
    for number, record in enumerate(reader, start=1):
        values = {(key or "").strip(): value or "" for key, value in record.items() if isinstance(value, str)}
        kind = KINDS.get(values.get("type", "").strip())
        if kind is None:
            errors.append(f"Row {number}: the type must be one of {', '.join(KINDS)}.")
            continue
        try:
            row_id = int(values.get("id", "").strip())
        except ValueError:
            errors.append(f"Row {number}: the id must be a number.")
            continue
        if (kind.key, row_id) in seen:
            errors.append(f"Row {number}: {kind.label} {row_id} is in the file more than once.")
            continue
        seen.add((kind.key, row_id))
        inputs.append(TranslationInput(
            kind, row_id, values.get("name", ""), values.get("description", ""), values.get("aliases", ""),
        ))
    return inputs, errors


# The page

def _run(function: Callable[[Session], Any]) -> Any:
    """Runs function with a new admin session in a worker thread and commits afterwards."""
    def run() -> Any:
        with admin_session_maker() as session:
            result = function(session)
            session.commit()
            return result
    return to_thread.run_sync(run)


def _page_inputs(form: Any, kind: Kind) -> tuple[list[TranslationInput], dict[int, dict[str, str]]]:
    """The texts of the table of the page, by the IDs of its rows."""
    inputs = []
    sent = {}
    for value in form.getlist("id"):
        if not str(value).isdigit():
            continue
        row_id = int(value)
        texts = {name: str(form.get(f"{name}-{row_id}", "")) for name in ("name", "description", "aliases")}
        confirm = f"confirm-{row_id}" in form
        sent[row_id] = {**texts, "confirm": "on" if confirm else ""}
        inputs.append(TranslationInput(kind, row_id, texts["name"], texts["description"], texts["aliases"], confirm=confirm))
    return inputs, sent


class TranslationsView(BaseView):
    """The overview of the translations with a table per kind to translate in, and the CSV download and upload."""

    # The menu merges items of the same name, and the category of the tables is "Translations" too: the menu shows
    # name_plural instead
    name = "Translation overview"
    name_plural = "Translations"
    icon = "fa-solid fa-language"

    @expose("/translations", methods=["GET", "POST"])
    async def translations(self, request: Request) -> Response:
        form: Any = await request.form() if request.method == "POST" else request.query_params
        language = str(form.get("language") or "")
        if language not in TRANSLATED_LANGUAGES:
            language = TRANSLATED_LANGUAGES[0]
        kind = KINDS.get(str(form.get("kind") or "")) or next(iter(KINDS.values()))
        show = str(form.get("show") or "")

        if request.method == "GET" and form.get("download") == "missing":
            content = await _run(lambda session: missing_csv(session, language))
            return Response(
                content, media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": f'attachment; filename="translations-{language}-missing.csv"'},
            )

        outcome = None
        sent: dict[int, dict[str, str]] = {}
        if request.method == "POST":
            if form.get("action") == "upload":
                upload = form.get("file")
                content = await upload.read() if isinstance(upload, UploadFile) else b""
                inputs, errors = parse_csv(content) if content else ([], ["Choose a CSV file first."])
                keep_english = form.get("keep_english") == "on"

                def upload(session: Session) -> Outcome:
                    # The lines that could be read are checked too, so that the admin sees every error at once
                    result = save_translations(session, language, inputs, from_file=True, keep_english=keep_english)
                    if errors:
                        session.rollback()
                        result.errors[:0] = errors
                    return result

                outcome = await _run(upload)
            else:
                inputs, sent = _page_inputs(form, kind)
                outcome = await _run(lambda session: save_translations(session, language, inputs))
            if not outcome.errors:
                url = request.url_for("admin:view-translations").include_query_params(
                    language=language, kind=kind.key, show=show or "missing", message=outcome.message(),
                )
                return RedirectResponse(url, status_code=303)

        def load(session: Session) -> tuple[list[Progress], str, list[Row]]:
            items = progress(session, language)
            shown = show
            if shown not in SHOW_OPTIONS or (shown == "outdated" and not kind.with_details):
                current = next(item for item in items if item.kind is kind)
                shown = "missing" if current.missing else "all"
            rows = load_rows(session, kind, language, shown)
            # A failed save shows the rows with the sent texts again
            for row in rows:
                if row.english.id in sent:
                    row.sent = sent[row.english.id]
                if outcome is not None:
                    row.error = outcome.row_errors.get((kind.key, row.english.id))
            # The loaded rows are only read by the template
            session.expunge_all()
            return items, shown, rows

        items, show, rows = await _run(load)
        return await self.templates.TemplateResponse(
            request, "translations.html",
            {
                "languages": LANGUAGE_CHOICES, "language": language, "language_name": language_name(language),
                "kinds": KINDS, "kind": kind, "show": show, "show_options": SHOW_OPTIONS,
                "progress": items, "current": next(item for item in items if item.kind is kind), "rows": rows,
                "errors": outcome.errors if outcome else [], "message": request.query_params.get("message"),
                "max_description_length": MAX_DESCRIPTION_LENGTH,
            },
            status_code=400 if outcome and outcome.errors else 200,
        )


# The translation fields of the forms of the English rows

if TYPE_CHECKING:
    # Only used together with AdminView, whose methods it extends
    _AdminViewBase = AdminView
else:
    _AdminViewBase = object


def _field(language: str, name: str) -> str:
    return f"translation_{language}_{name}"


class TranslationFieldsMixin(_AdminViewBase):
    """
    Adds the translations into every language of TRANSLATED_LANGUAGES to the create and edit forms of the English rows,
    saved in the same transaction. An empty name removes the translation.
    """
    translation_kind: ClassVar[str]

    async def scaffold_form(self, rules: Sequence[MODEL_ATTR] | None = None) -> type[Form]:
        form = await super().scaffold_form(rules)
        kind = KINDS[self.translation_kind]
        fields: dict[str, Any] = {}
        for language in TRANSLATED_LANGUAGES:
            label = language_name(language)
            fields[_field(language, "name")] = StringField(
                f"Name ({label})", [Optional(), Length(max=kind.name_length)],
                description="Empty shows the English name.", render_kw={"class": "form-control", "maxlength": kind.name_length},
            )
            if kind.with_details:
                fields[_field(language, "description")] = TextAreaField(
                    f"Description ({label})", [Optional(), Length(max=MAX_DESCRIPTION_LENGTH)],
                    description="Empty shows the English description.",
                    render_kw={"class": "form-control", "rows": 3, "maxlength": MAX_DESCRIPTION_LENGTH},
                )
                fields[_field(language, "aliases")] = StringListField(
                    f"Aliases ({label})",
                    description=f"Other {label} names, separated by commas. The search also finds the English aliases.",
                    render_kw={"class": "form-control"},
                )
        metaclass: Any = type(form)
        return metaclass(f"{form.__name__}WithTranslations", (form,), fields)

    async def get_form_data_for_edit(self, obj: Any) -> dict[str, Any]:
        data = await super().get_form_data_for_edit(obj)
        kind = KINDS[self.translation_kind]
        translation_model = kind.translation_model
        columns = [translation_model.language, translation_model.name]
        if kind.with_details:
            columns += [translation_model.description, translation_model.aliases]
        rows = await self.run_in_session(
            lambda session: session.execute(select(*columns).where(kind.translation_id == obj.id)).all()
        )
        for language, name, *details in rows:
            data[_field(language, "name")] = name
            if kind.with_details:
                data[_field(language, "description")], data[_field(language, "aliases")] = details
        return data

    async def on_model_change(self, data: dict, model: Any, is_created: bool, request: Request, session: Session | AsyncSession | None = None) -> None:
        await super().on_model_change(data, model, is_created, request, session)
        sent = {key: data.pop(key) for key in [key for key in data if key.startswith("translation_")]}
        if not sent:
            return
        kind = KINDS[self.translation_kind]
        translation_model = kind.translation_model
        translations = {translation.language: translation for translation in model.translations}
        for language in TRANSLATED_LANGUAGES:
            translation = translations.get(language)
            name = (sent.get(_field(language, "name")) or "").strip()
            if not name:
                if translation is not None:
                    model.translations.remove(translation)
                continue
            if kind.unique_names:
                with admin_session_maker() as session:
                    owner = session.scalar(
                        select(kind.translation_id)
                        .where(translation_model.language == language, translation_model.name == name)
                    )
                if owner is not None and owner != model.id:
                    raise ValueError(
                        f'"{name}" is already the {language_name(language)} name of {kind.label.lower()} {owner}.'
                    )
            values: dict[str, Any] = {"name": name}
            if kind.with_details:
                aliases = sent.get(_field(language, "aliases")) or []
                if error := _aliases_error(aliases):
                    raise ValueError(f"{language_name(language)} aliases: {error}")
                values |= {"description": (sent.get(_field(language, "description")) or "").strip() or None, "aliases": aliases}
            if translation is None:
                # The ID is set right away for an existing row, so that app.admin.base marks the exercise as updated
                references = {kind.foreign_key: model.id} if model.id is not None else {}
                model.translations.append(translation_model(**references, language=language, **values))
            else:
                for key, value in values.items():
                    if getattr(translation, key) != value:
                        setattr(translation, key, value)


# The tables of the Translations menu

class OutdatedFilter:
    """The exercise translations whose exercise changed after they were translated."""
    has_operator = False
    default_value: UnsetAny = _UNSET
    template = "sqladmin/filters/lookup_filter.html"
    title = "Outdated"
    parameter_name = "outdated"

    async def lookups(self, request: Request, model: Any, run_query: Any) -> list[tuple[str, str]]:
        return [("__all", "All"), ("yes", "Outdated")]

    async def get_filtered_query(self, query: Select, value: Any, model: Any) -> Select:
        if value != "yes":
            return query
        return query.join(Exercise, Exercise.id == ExerciseTranslation.exercise_id).where(
            Exercise.updated_at > ExerciseTranslation.updated_at
        )


class TranslationAdmin(AdminView):
    category = "Translations"
    category_icon = "fa-solid fa-language"
    column_searchable_list = ["name"]
    form_overrides: ClassVar[dict[str, Any]] = {"language": SelectField}
    form_args: ClassVar[dict[str, Any]] = {"language": {"choices": LANGUAGE_CHOICES}}


class EquipmentTranslationAdmin(TranslationAdmin, model=EquipmentTranslation):
    name = "Equipment translation"
    column_list = ["equipment_id", "language", "name"]
    column_sortable_list = ["equipment_id", "language", "name"]
    column_details_list = column_list
    column_filters = [
        StaticValuesFilter(EquipmentTranslation.language, LANGUAGE_CHOICES, title="Language"),
        ValueFilter(EquipmentTranslation.equipment_id, "Equipment ID"),
    ]
    column_labels = {"equipment_id": "Equipment"}
    column_formatters = {"equipment_id": link_to("equipment")}
    column_formatters_detail = column_formatters
    form_columns = column_list


class MuscleGroupTranslationAdmin(TranslationAdmin, model=MuscleGroupTranslation):
    name = "Muscle group translation"
    column_list = ["muscle_group_id", "language", "name"]
    column_sortable_list = ["muscle_group_id", "language", "name"]
    column_details_list = column_list
    column_filters = [
        StaticValuesFilter(MuscleGroupTranslation.language, LANGUAGE_CHOICES, title="Language"),
        ValueFilter(MuscleGroupTranslation.muscle_group_id, "Muscle Group ID"),
    ]
    column_labels = {"muscle_group_id": "Muscle group"}
    column_formatters = {"muscle_group_id": link_to("muscle-group")}
    column_formatters_detail = column_formatters
    form_columns = column_list


class MuscleTranslationAdmin(TranslationAdmin, model=MuscleTranslation):
    name = "Muscle translation"
    column_list = ["muscle_id", "language", "name"]
    column_sortable_list = ["muscle_id", "language", "name"]
    column_details_list = column_list
    column_filters = [
        StaticValuesFilter(MuscleTranslation.language, LANGUAGE_CHOICES, title="Language"),
        ValueFilter(MuscleTranslation.muscle_id, "Muscle ID"),
    ]
    column_labels = {"muscle_id": "Muscle"}
    column_formatters = {"muscle_id": link_to("muscle")}
    column_formatters_detail = column_formatters
    form_columns = column_list


class ExerciseTranslationAdmin(TranslationAdmin, model=ExerciseTranslation):
    """Changes are delivered to the clients as an update of the exercise."""
    name = "Exercise translation"
    column_list = ["exercise_id", "language", "name", "description", "aliases", "updated_at"]
    column_sortable_list = ["exercise_id", "language", "name", "updated_at"]
    column_searchable_list = ["name", "description"]
    column_details_list = column_list
    column_filters = [
        StaticValuesFilter(ExerciseTranslation.language, LANGUAGE_CHOICES, title="Language"),
        OutdatedFilter(),
        ValueFilter(ExerciseTranslation.exercise_id, "Exercise ID"),
    ]
    column_labels = {"exercise_id": "Exercise", "updated_at": "Translated at"}
    column_formatters = {"exercise_id": link_to("exercise"), "description": truncate(80)}
    column_formatters_detail = {"exercise_id": link_to("exercise")}
    form_columns = ["exercise_id", "language", "name", "description", "aliases"]
    form_overrides: ClassVar[dict[str, Any]] = {"language": SelectField, "aliases": StringListField}
    form_args: ClassVar[dict[str, Any]] = {
        "language": {"choices": LANGUAGE_CHOICES},
        "description": {"validators": [Optional(), Length(max=MAX_DESCRIPTION_LENGTH)], "description": "Empty shows the English description."},
        "aliases": {"description": "Other names in the language, separated by commas. The search also finds the English aliases."},
    }

    @action("still-correct", "Still correct", "Mark the selected translations as still correct for their exercise?")
    async def still_correct_action(self, request: Request) -> RedirectResponse:
        def confirm(session: Session, translation: ExerciseTranslation) -> None:
            translation.updated_at = func.now()
        return await self.for_each_selected(request, confirm)
