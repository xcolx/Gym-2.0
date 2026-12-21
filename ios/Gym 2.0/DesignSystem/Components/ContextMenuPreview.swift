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
}

private struct ContextMenuPreviewHost<Content: View, Preview: View>: UIViewRepresentable {

    let content: Content
    let preview: () -> Preview
    let actions: [ContextMenuAction]

    func makeCoordinator() -> Coordinator {
        Coordinator(parent: self)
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
        container.addInteraction(UIContextMenuInteraction(delegate: context.coordinator))
        return container
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        context.coordinator.parent = self
        context.coordinator.host?.rootView = content
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UIView, context: Context) -> CGSize? {
        guard let host = context.coordinator.host else { return nil }
        let width = proposal.width ?? uiView.window?.bounds.width ?? 390
        let size = host.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude))
        return CGSize(width: width, height: size.height)
    }

    final class Coordinator: NSObject, UIContextMenuInteractionDelegate {

        var parent: ContextMenuPreviewHost
        var host: UIHostingController<Content>?

        init(parent: ContextMenuPreviewHost) {
            self.parent = parent
        }

        func contextMenuInteraction(_ interaction: UIContextMenuInteraction, configurationForMenuAtLocation location: CGPoint) -> UIContextMenuConfiguration? {
            let parent = parent
            let screen = interaction.view?.window?.bounds.size ?? CGSize(width: 390, height: 844)
            return UIContextMenuConfiguration(identifier: nil) {
                let preview = parent.preview()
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
                UIMenu(children: parent.actions.map { action in
                    UIAction(title: String(localized: action.title), image: UIImage(systemName: action.systemImage)) { _ in
                        action.handler()
                    }
                })
            }
        }

        // A tap on the preview: run the first action once the menu is gone
        func contextMenuInteraction(_ interaction: UIContextMenuInteraction, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimating) {
            guard let action = parent.actions.first?.handler else { return }
            animator.preferredCommitStyle = .dismiss
            animator.addCompletion {
                action()
            }
        }
    }
}
