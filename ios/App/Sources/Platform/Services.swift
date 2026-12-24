import UIKit
import CoreLocation
import UltimateCore

/// Rete: sessione senza cookie né cache; i reindirizzamenti sono rifiutati, così i dati vanno solo ai server consentiti.
final class NetworkClient: NSObject, URLSessionTaskDelegate {
    private lazy var session: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 30
        configuration.httpCookieStorage = nil
        configuration.urlCache = nil
        return URLSession(configuration: configuration, delegate: self, delegateQueue: nil)
    }()

    func send(_ request: HTTPRequest, completion: @escaping @MainActor (HTTPResponse?) -> Void) {
        var out = URLRequest(url: request.url)
        out.httpMethod = request.method
        out.httpBody = request.body
        for (name, value) in request.headers { out.setValue(value, forHTTPHeaderField: name) }
        session.dataTask(with: out) { data, response, _ in
            let result = (response as? HTTPURLResponse).map {
                HTTPResponse(status: $0.statusCode, body: String(decoding: data ?? Data(), as: UTF8.self))
            }
            Task { @MainActor in completion(result) }
        }.resume()
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

/// Posizione, chiesta solo quando si tocca il tasto del vento. Precisione al chilometro: basta per il meteo.
@MainActor
final class LocationProvider: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var pending: [@MainActor (Double?, Double?) -> Void] = []

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
    }

    func request(_ completion: @escaping @MainActor (Double?, Double?) -> Void) {
        pending.append(completion)
        advance(manager.authorizationStatus)
    }

    private func advance(_ status: CLAuthorizationStatus) {
        guard !pending.isEmpty else { return }
        switch status {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse: manager.requestLocation()
        default: finish(nil, nil)
        }
    }

    private func finish(_ latitude: Double?, _ longitude: Double?) {
        let waiting = pending
        pending = []
        for completion in waiting { completion(latitude, longitude) }
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        Task { @MainActor in if status != .notDetermined { self.advance(status) } }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        let coordinate = locations.last?.coordinate
        Task { @MainActor in self.finish(coordinate?.latitude, coordinate?.longitude) }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in self.finish(nil, nil) }
    }
}

@MainActor
final class Haptics {
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let strong = UIImpactFeedbackGenerator(style: .heavy)
    private let notification = UINotificationFeedbackGenerator()

    func play(_ kind: String?) {
        switch kind {
        case "success": notification.notificationOccurred(.success)
        case "strong": strong.impactOccurred()
        case "warning": notification.notificationOccurred(.warning)   // meta subita: diversa dal goal anche senza guardare
        default: light.impactOccurred()
        }
    }
}
