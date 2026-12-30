import XCTest

/// Drives the real app against the platform server with TEST DATA. Start it with: node platform/test/mobile.mjs --ios
/// Each screen is kept as an attachment in the result bundle.
@MainActor final class ScreensTests: XCTestCase {
    private var app: XCUIApplication!
    private var env: [String: String] { ProcessInfo.processInfo.environment }
    override func setUp() async throws { continueAfterFailure = false }
    private func start(_ server: String? = nil) throws { guard let url = server ?? env["KG_TEST_URL"] else { throw XCTSkip("Needs a test server") }; app = XCUIApplication(); app.launchEnvironment["KOLMAN_SERVER"] = url; app.launch() }
    private func shot(_ name: String) { let a = XCTAttachment(screenshot: app.screenshot(), quality: .original); a.name = name; a.lifetime = .keepAlways; add(a) }
    private func see(_ text: String) { XCTAssertTrue(app.staticTexts[text].waitForExistence(timeout: 15), "missing: \(text)") }
    private func signIn(_ email: String) throws {
        app.tabBars.buttons["Account"].tap(); let password = try XCTUnwrap(env["KG_TEST_PASSWORD"])
        let e = app.textFields["Email"]; XCTAssertTrue(e.waitForExistence(timeout: 10)); e.tap(); e.typeText(email); let p = app.secureTextFields["Password"]; p.tap(); p.typeText(password); app.buttons["Sign in"].tap()
    }
    func testVisitorReadsAndMustCompleteTheForm() throws {
        try start(); see("Good grain, months after harvest"); shot("home"); app.tabBars.buttons["Products"].tap(); shot("products"); app.tabBars.buttons["Guides"].tap(); shot("guides")
        app.tabBars.buttons["Home"].tap(); app.buttons["Send an enquiry"].tap(); let send = app.buttons["Send enquiry"]; XCTAssertTrue(send.waitForExistence(timeout: 5)); while !send.isHittable { app.swipeUp() }; send.tap(); see("Please check the highlighted fields."); shot("enquiry-errors")
        try app.performAccessibilityAudit(for: [.contrast, .elementDetection, .hitRegion, .sufficientElementDescription])
    }
    func testCustomerSeesTheirRecordsAndNoStaffWork() throws { try start(); try signIn("test.customer@test.invalid"); XCTAssertTrue(app.navigationBars["Account"].buttons["Settings"].waitForExistence(timeout: 15)); shot("account"); XCTAssertFalse(app.tabBars.buttons["Work"].exists); app.buttons["Settings"].tap(); let out = app.buttons["Sign out"]; XCTAssertTrue(out.waitForExistence(timeout: 10)); while !out.isHittable { app.swipeUp() }; out.tap(); XCTAssertTrue(app.secureTextFields["Password"].waitForExistence(timeout: 10)) }
    func testStaffSeeWork() throws { try start(); try signIn("test.admin@test.invalid"); XCTAssertTrue(app.tabBars.buttons["Work"].waitForExistence(timeout: 15)); see("Your tasks"); shot("work") }
    func testNoConnectionIsExplained() throws { try start("http://localhost:9"); see("No connection"); shot("offline"); XCTAssertTrue(app.buttons["Try again"].exists) }
}
