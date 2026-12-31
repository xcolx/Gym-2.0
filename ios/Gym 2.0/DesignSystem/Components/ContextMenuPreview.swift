//
//  ContextMenuPreview.swift
//  Gym 2.0
//
//  Created by Colin Rüegg on 07.12.2026.
//

import SwiftUI
import UIKit

/// An action of the menu below the preview of `contextMenuPreview`
struct ContextMenuAction {
    let title: LocalizedStringResource
    let systemImage: String
    let handler: () -> Void
}

extension View {
    /// A long press shows `preview` above the menu with `actions`, and a tap on the preview runs the first action, like
    /// opening a link from its preview. SwiftUI's `contextMenu(menuItems:preview:)` can't react to a tap on the
    /// preview, so this uses UIKit's context menu interaction. A single tap does nothing, so no action happens by
    /// accident.
    ///
    /// The view and the preview are hosted by UIKit, so the environment of SwiftUI doesn't reach them: pass in what
    /// they need, e.g. `.environment(userSettings)`. The preview is made when the long press starts.
    func contextMenuPreview<Preview: View>(
        actions: [ContextMenuAction],
        @ViewBuilder preview: @escaping () -> Preview
    ) -> some View {
        ContextMenuPreviewHost(content: self, preview: preview, actions: actions)
            // VoiceOver users don't do the long press
            .accessibilityActions {
                ForEach(Array(actions.enumerated()), id: \.offset) { _, action in
                    Button(String(localized: action.title), action: action.handler)
                }
            }
    }

    /// `contextMenuPreview` for a row of a `List`: the long press works on the whole row, which stays in SwiftUI, so
    /// its link, buttons and swipe actions keep working. A tap on the preview runs `onTapPreview`, which isn't in the
    /// menu. Only the preview is hosted by UIKit and needs its environment passed in.
    func listRowContextMenuPreview<Preview: View>(
        actions: [ContextMenuAction],
        onTapPreview: @escaping () -> Void,
        @ViewBuilder preview: @escaping () -> Preview
    ) -> some View {
        background {
            ListRowContextMenuPreview(preview: preview, actions: actions, onTapPreview: onTapPreview)
                .accessibilityHidden(true)
        }
        // VoiceOver users don't do the long press
        .accessibilityActions {
            ForEach(Array(actions.enumerated()), id: \.offset) { _, action in
                Button(String(localized: action.title), action: action.handler)
            }
        }
    }
}

private struct ContextMenuPreviewHost<Content: View, Preview: View>: UIViewRepresentable {

    let content: Content
    let preview: () -> Preview
    let actions: [ContextMenuAction]

    func makeCoordinator() -> Coordinator {
        Coordinator(menu: ContextMenuPreviewDelegate(preview: preview, actions: actions, onTapPreview: actions.first?.handler))
    }

    func makeUIView(context: Context) -> UIView {
        let host = UIHostingController(rootView: content)
        host.view.backgroundColor = .clear
        host.view.translatesAutoresizingMaskIntoConstraints = false
        context.coordinator.host = host

        let container = UIView()
        container.backgroundColor = .clear
        container.addSubview(host.view)
        NSLayoutConstraint.activate([
            host.view.topAnchor.constraint(equalTo: container.topAnchor),
            host.view.bottomAnchor.constraint(equalTo: container.bottomAnchor),
            host.view.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            host.view.trailingAnchor.constraint(equalTo: container.trailingAnchor)
        ])
        container.addInteraction(UIContextMenuInteraction(delegate: context.coordinator.menu))
        return container
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.menu.update(preview: preview, actions: actions, onTapPreview: actions.first?.handler)
        context.coordinator.host?.rootView = content
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UIView, context: Context) -> CGSize? {
        guard let host = context.coordinator.host else { return nil }
        let width = proposal.width ?? uiView.window?.bounds.width ?? 390
        let size = host.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: size.height)
    }

    final class Coordinator {

        let menu: ContextMenuPreviewDelegate<Preview>
        var host: UIHostingController<Content>?

        init(menu: ContextMenuPreviewDelegate<Preview>) {
            self.menu = menu
        }
    }
}

/// An invisible view in the background of a row, which adds the context menu to the cell of the `List` it's in
private struct ListRowContextMenuPreview<Preview: View>: UIViewRepresentable {

    let preview: () -> Preview
    let actions: [ContextMenuAction]
    let onTapPreview: () -> Void

    func makeCoordinator() -> ContextMenuPreviewDelegate<Preview> {
        ContextMenuPreviewDelegate(preview: preview, actions: actions, onTapPreview: onTapPreview)
    }

    func makeUIView(context: Context) -> CellInteractionView {
        CellInteractionView(interaction: UIContextMenuInteraction(delegate: context.coordinator))
    }

    func updateUIView(_ uiView: CellInteractionView, context: Context) {
        context.coordinator.update(preview: preview, actions: actions, onTapPreview: onTapPreview)
    }

    static func dismantleUIView(_ uiView: CellInteractionView, coordinator: ContextMenuPreviewDelegate<Preview>) {
        uiView.detach()
    }
}

/// Keeps its interaction on the cell it's in. The list reuses the cells, so it moves along with the row.
private final class CellInteractionView: UIView {

    private let interaction: UIInteraction

    init(interaction: UIInteraction) {
        self.interaction = interaction
        super.init(frame: .zero)
        isUserInteractionEnabled = false
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        guard window != nil else { return detach() }
        let cell = sequence(first: self as UIView, next: \.superview).first { $0 is UICollectionViewCell }
        guard interaction.view !== cell else { return }
        detach()
        cell?.addInteraction(interaction)
    }

    func detach() {
        interaction.view?.removeInteraction(interaction)
    }
}

/// Shows the preview and the menu of a long press
private final class ContextMenuPreviewDelegate<Preview: View>: NSObject, UIContextMenuInteractionDelegate {

    private var preview: () -> Preview
    private var actions: [ContextMenuAction]
    private var onTapPreview: (() -> Void)?

    init(preview: @escaping () -> Preview, actions: [ContextMenuAction], onTapPreview: (() -> Void)?) {
        self.preview = preview
        self.actions = actions
        self.onTapPreview = onTapPreview
    }

    func update(preview: @escaping () -> Preview, actions: [ContextMenuAction], onTapPreview: (() -> Void)?) {
        self.preview = preview
        self.actions = actions
        self.onTapPreview = onTapPreview
    }

    func contextMenuInteraction(_ interaction: UIContextMenuInteraction, configurationForMenuAtLocation location: CGPoint) -> UIContextMenuConfiguration? {
        let makePreview = preview
        let actions = actions
        let screen = interaction.view?.window?.bounds.size ?? CGSize(width: 390, height: 844)
        return UIContextMenuConfiguration(identifier: nil) {
            let preview = makePreview()
            // The width of the screen less the margins, at most the width of a sheet on the iPad. Shorter than the
            // screen, so that the action fits below, the rest is cut off at the bottom.
            let width = min(screen.width - 32, 540)
            let height = UIHostingController(rootView: preview)
                .sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude)).height
            // A scroll view that doesn't scroll keeps the top in place: a frame aligned to the top still centered
            // the overflowing preview, which cut off its top
            let controller = UIHostingController(rootView: ScrollView {
                preview
            }
            .scrollDisabled(true)
            .scrollIndicators(.hidden)
            )
            controller.preferredContentSize = CGSize(width: width, height: min(height, screen.height * 0.65))
            controller.view.backgroundColor = .systemGroupedBackground
            return controller
        } actionProvider: { _ in
            UIMenu(children: actions.map { action in
                UIAction(title: String(localized: action.title), image: UIImage(systemName: action.systemImage)) { _ in
                    action.handler()
                }
            })
        }
    }

    // Once the menu is gone
    func contextMenuInteraction(_ interaction: UIContextMenuInteraction, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimating) {
        guard let onTapPreview else { return }
        animator.preferredCommitStyle = .dismiss
        animator.addCompletion {
            onTapPreview()
        }
    }
}
