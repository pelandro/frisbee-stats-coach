import UIKit
import PhotosUI
import UniformTypeIdentifiers
import UltimateCore

/// Le finestre di sistema (condivisione, scelta di file e foto) si presentano dal controller in primo piano:
/// funzionano anche quando è già aperto un pannello dell'app.
@MainActor
final class SystemPresenter: NSObject, UIDocumentPickerDelegate, PHPickerViewControllerDelegate {
    private var filesCompletion: (@MainActor ([(name: String, mime: String, data: Data)], Bool) -> Void)?
    private var photoCompletion: (@MainActor (String?) -> Void)?
    private static let maxFileBytes = 30 * 1_000_000

    private func topController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        var top = scenes.flatMap(\.windows).first(where: \.isKeyWindow)?.rootViewController
        while let next = top?.presentedViewController, !next.isBeingDismissed { top = next }
        return top
    }

    private func present(_ controller: UIViewController, attempts: Int = 10, failed: @escaping @MainActor () -> Void) {
        if let top = topController(), !top.isBeingPresented, !top.isBeingDismissed {
            if let popover = controller.popoverPresentationController {   // iPad: senza un punto di aggancio va in errore
                popover.sourceView = top.view
                popover.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.midY, width: 0, height: 0)
                popover.permittedArrowDirections = []
            }
            top.present(controller, animated: true)
        } else if attempts > 0 {
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: 300_000_000)
                self.present(controller, attempts: attempts - 1, failed: failed)
            }
        } else {
            failed()
        }
    }

    // MARK: condivisione

    func share(_ files: [EngineEvent.SharedFile], completion: @escaping @MainActor (Bool) -> Void) {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("condivisi/\(UUID().uuidString)", isDirectory: true)
        var urls: [URL] = []
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            for file in files {
                let name = (file.name as NSString).lastPathComponent
                let url = folder.appendingPathComponent(name.isEmpty ? "file" : name)
                try file.data.write(to: url, options: .atomic)
                urls.append(url)
            }
        } catch {
            completion(false)
            return
        }
        guard !urls.isEmpty else { completion(false); return }
        let sheet = UIActivityViewController(activityItems: urls, applicationActivities: nil)
        sheet.completionWithItemsHandler = { _, completed, _, _ in
            try? FileManager.default.removeItem(at: folder)
            Task { @MainActor in completion(completed) }
        }
        present(sheet) { completion(false) }
    }

    // MARK: file

    func pickFiles(completion: @escaping @MainActor ([(name: String, mime: String, data: Data)], Bool) -> Void) {
        filesCompletion = completion
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf, .json, .plainText], asCopy: true)
        picker.allowsMultipleSelection = true
        picker.delegate = self
        present(picker) { completion([], false) }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        var files: [(name: String, mime: String, data: Data)] = []
        var skipped = false
        for url in urls {
            let size = (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0
            guard size <= Self.maxFileBytes, let data = try? Data(contentsOf: url) else { skipped = true; continue }
            let mime = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
            files.append((url.lastPathComponent, mime, data))
        }
        filesCompletion?(files, skipped)
        filesCompletion = nil
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        filesCompletion?([], false)
        filesCompletion = nil
    }

    // MARK: foto (il selettore di sistema non richiede il permesso di accesso alla libreria)

    func pickPhoto(completion: @escaping @MainActor (String?) -> Void) {
        photoCompletion = completion
        var configuration = PHPickerConfiguration()
        configuration.filter = .images
        configuration.selectionLimit = 1
        let picker = PHPickerViewController(configuration: configuration)
        picker.delegate = self
        present(picker) { completion(nil) }
    }

    nonisolated func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        let provider = results.first?.itemProvider
        Task { @MainActor in
            picker.dismiss(animated: true)
            self.load(provider)
        }
    }

    private func load(_ provider: NSItemProvider?) {
        let completion = photoCompletion
        photoCompletion = nil
        guard let provider, provider.canLoadObject(ofClass: UIImage.self) else {
            completion?(nil)
            return
        }
        provider.loadObject(ofClass: UIImage.self) { object, _ in
            let dataURL = (object as? UIImage).flatMap(Self.playerPhoto)
            Task { @MainActor in completion?(dataURL) }
        }
    }

    /// Come nella PWA: ritaglio quadrato al centro, 128 px, JPEG.
    nonisolated private static func playerPhoto(_ image: UIImage) -> String? {
        let side = min(image.size.width, image.size.height)
        guard side > 0 else { return nil }
        let target: CGFloat = 128
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let data = UIGraphicsImageRenderer(size: CGSize(width: target, height: target), format: format).jpegData(withCompressionQuality: 0.72) { context in
            UIColor.white.setFill()
            context.fill(CGRect(x: 0, y: 0, width: target, height: target))
            let scale = target / side
            let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
            image.draw(in: CGRect(x: (target - size.width) / 2, y: (target - size.height) / 2, width: size.width, height: size.height))
        }
        return "data:image/jpeg;base64," + data.base64EncodedString()
    }
}
