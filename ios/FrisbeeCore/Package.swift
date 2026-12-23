// swift-tools-version:5.9
// Nucleo dell'app iOS senza interfaccia: esegue la logica della PWA in JavaScriptCore e la salva su file.
// Si compila e si prova anche su Linux (con libjavascriptcoregtk): vedi docs/ios/COMPILARE.md.
import PackageDescription

let package = Package(
    name: "FrisbeeCore",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [.library(name: "FrisbeeCore", targets: ["FrisbeeCore"])],
    targets: [
        .systemLibrary(name: "CJavaScriptCore", pkgConfig: "javascriptcoregtk-4.1"),
        .target(
            name: "FrisbeeCore",
            dependencies: [.target(name: "CJavaScriptCore", condition: .when(platforms: [.linux]))],
            resources: [.copy("Resources/engine.js")]
        ),
        .testTarget(name: "FrisbeeCoreTests", dependencies: ["FrisbeeCore"])
    ]
)
