// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KolmanCore", platforms: [.iOS(.v17), .macOS(.v14)],
    products: [.library(name: "KolmanCore", targets: ["KolmanCore"])],
    targets: [.target(name: "KolmanCore"), .testTarget(name: "KolmanCoreTests", dependencies: ["KolmanCore"])]
)
