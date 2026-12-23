// swift-tools-version:5.9
// Nucleo dell'app iOS senza interfaccia: esegue la logica della PWA in JavaScriptCore e la salva su file.
// Si compila e si prova anche su Linux (con libjavascriptcoregtk): vedi docs/ios/COMPILARE.md.
import PackageDescription

let package = Package(
    name: "UltimateCore",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [.library(name: "UltimateCore", targets: ["UltimateCore"])],
    targets: [
        .systemLibrary(name: "CJavaScriptCore", pkgConfig: "javascriptcoregtk-4.1"),
        .target(
            name: "UltimateCore",
            dependencies: [.target(name: "CJavaScriptCore", condition: .when(platforms: [.linux]))],
            resources: [.copy("Resources/engine.js")]
        ),
        .testTarget(name: "UltimateCoreTests", dependencies: ["UltimateCore"])
    ]
)
