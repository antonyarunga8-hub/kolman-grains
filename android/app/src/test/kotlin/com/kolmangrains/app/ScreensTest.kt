package com.kolmangrains.app

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertTouchHeightIsEqualTo
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.dp
import androidx.work.Configuration
import com.kolmangrains.core.Store
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Robolectric has no hardware keystore, so tests keep secrets in memory, and it creates the app before WorkManager's start-up provider. The rest is the real app. */
class TestApp : KolmanApp(), Configuration.Provider {
    override val workManagerConfiguration get() = Configuration.Builder().build()
    override val server get() = System.getenv("KG_TEST_URL") ?: "http://127.0.0.1:9"
    override fun secure() = object : Store { val m = mutableMapOf<String, String>(); override fun read(key: String) = m[key]; override fun write(key: String, value: String?) { if (value == null) m.remove(key) else m[key] = value } }
}

/** The real activity and screens, drawn on the JVM by Robolectric against the real server with TEST DATA. Run with: node platform/test/mobile.mjs :app:testDebugUnitTest */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = TestApp::class, sdk = [34], qualifiers = "w411dp-h891dp-xhdpi")
class ScreensTest {
    @get:Rule val ui = createAndroidComposeRule<MainActivity>()
    private val pictures = System.getenv("KG_SHOTS") != null; private val live = System.getenv("KG_TEST_URL") != null && !pictures; private val password = System.getenv("KG_TEST_PASSWORD").orEmpty()
    @Before fun ready() { ui.waitForIdle() }

    private fun find(text: String): SemanticsNodeInteraction { ui.waitUntil(20_000) { ui.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty() }; return ui.onAllNodesWithText(text, substring = true).onFirst() }
    private fun reach(text: String) = apply { ui.waitUntil(20_000) { runCatching { ui.onAllNodes(hasScrollAction()).onFirst().performScrollToNode(hasText(text, substring = true)) }.isSuccess } }
    private fun tap(text: String) { ui.waitUntil(20_000) { ui.onAllNodes(hasText(text, substring = true) and hasClickAction()).fetchSemanticsNodes().isNotEmpty() }; ui.onAllNodes(hasText(text, substring = true) and hasClickAction()).onFirst().performClick(); ui.waitForIdle() }
    private fun shot(name: String) { Thread.sleep(700); ui.waitForIdle(); val dir = System.getenv("KG_SHOTS") ?: return; File(dir).mkdirs(); val view = ui.activity.window.decorView; val picture = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888); ui.runOnUiThread { view.draw(Canvas(picture)) }; File(dir, "android-$name.jpg").outputStream().use { picture.compress(Bitmap.CompressFormat.JPEG, 88, it) } }
    private fun signIn(email: String) { tap("Account"); find("Follow your enquiries"); ui.onNodeWithText("Email").performTextInput(email); ui.onNodeWithText("Password").performTextInput(password); ui.onAllNodes(hasText("Sign in") and hasClickAction()).onFirst().performClick() }
    private fun back() { ui.onNodeWithContentDescription("Back").assertTouchHeightIsEqualTo(48.dp).performClick(); ui.waitForIdle() }

    /** The published pictures. The database behind them holds no test records, so lists show their real empty states. */
    @Test fun `pictures for the documentation`() {
        assumeTrue(pictures); find("Good grain, months after harvest")
        tap("Products"); find("Grain storage"); shot("products"); tap("Grain storage"); find("Store confidently"); shot("product-range"); reach("Ask about this"); shot("product-item"); back()
        tap("Guides"); find("Understanding grain moisture"); shot("guides"); tap("Understanding grain moisture"); find("What the number on the meter means"); shot("guide"); back()
        tap("Home"); find("What do you need to do?"); Thread.sleep(6000); shot("home"); tap("Send an enquiry"); find("Which range?"); shot("enquiry"); ui.onAllNodes(hasText("Send enquiry") and hasClickAction()).onFirst().performScrollTo().performClick(); find("Enter your name."); shot("enquiry-errors"); back()
        tap("Account"); find("Follow your enquiries"); shot("login"); signIn("admin@localhost"); find("Waiting for your approval"); shot("dashboard"); reach("Records"); shot("records"); reach("Leads"); ui.onAllNodes(hasText("Leads") and hasClickAction()).onFirst().performClick(); find("Nothing here"); shot("leads-empty")
    }
    @Test fun visitor() {
        assumeTrue(live); find("Good grain, months after harvest").assertIsDisplayed(); shot("home")
        tap("Products"); find("Grain storage"); shot("products"); tap("Grain storage"); find("Store confidently"); shot("range-storage"); reach("Ask about this"); shot("range-storage-item"); back()
        tap("Guides"); find("Understanding grain moisture"); shot("guides"); tap("Understanding grain moisture"); find("What the number on the meter means"); shot("guide"); reach("Sources"); back()
        tap("Home"); tap("Send an enquiry"); find("Which range?"); shot("enquiry"); ui.onAllNodes(hasText("Send enquiry") and hasClickAction()).onFirst().performScrollTo().performClick(); find("Please check the highlighted fields."); find("Enter your name."); shot("enquiry-errors")
        ui.onNodeWithText("Message").performScrollTo().performTextInput("TEST DATA from the app"); ui.onNodeWithText("Name").performTextInput("TEST Visitor"); ui.onNodeWithText("Email").performTextInput("test.visitor@test.invalid")
        ui.onAllNodes(hasText("Send enquiry") and hasClickAction()).onFirst().performScrollTo().performClick(); find("Your reference is ENQ-"); shot("enquiry-received")
    }
    @Test fun customer() {
        assumeTrue(live); tap("Account"); find("Follow your enquiries"); shot("sign-in"); signIn("test.customer@test.invalid"); find("Hello, Test"); shot("account")
        tap("Quotations"); find("QUO-"); shot("quotations"); tap("QUO-"); find("Valid until"); shot("quotation"); back(); back()
        tap("Orders"); find("ORD-"); tap("ORD-"); find("TEST item"); shot("order"); back(); back()
        tap("Support"); find("sensor offline"); shot("support"); tap("sensor offline"); find("Your message"); shot("support-request"); back(); back()
        tap("Enquiries"); find("ENQ-"); shot("enquiries"); back(); tap("Documents"); find("TEST document"); shot("documents"); back()
        tap("Settings"); find("Your details"); shot("settings"); reach("Sign out"); reach("Version"); ui.onAllNodes(hasText("Sign out") and hasClickAction()).fetchSemanticsNodes().size.let { n -> ui.onAllNodes(hasText("Sign out") and hasClickAction())[n - 1].performClick() }; find("Follow your enquiries")
    }
    @Test fun staff() {
        assumeTrue(live); signIn("test.admin@test.invalid"); find("Hello, Test"); find("Waiting for your approval"); shot("staff-work"); reach("Records"); shot("staff-records"); reach("Leads"); ui.onAllNodes(hasText("Leads") and hasClickAction()).onFirst().performClick()
        find("grain drying"); shot("staff-leads"); tap("TEST Miller B"); find("Stage"); shot("staff-lead"); reach("Save note"); ui.onNodeWithText("Add a note").performTextInput("TEST note from the app"); tap("Save note"); reach("TEST note from the app"); find("TEST note from the app").assertIsDisplayed()
    }
    @Test fun `with no server the app explains itself and keeps the enquiry`() {
        assumeTrue(!live && !pictures); find("No connection").assertIsDisplayed(); shot("offline"); tap("Account"); find("Follow your enquiries").assertIsDisplayed()
        val k = (ui.activity.application as KolmanApp).kolman; kotlinx.coroutines.runBlocking { k.sendEnquiry(k.newDraft("TEST", "t@test.invalid", "", "", "", "", "", "TEST")) }; assert(k.waiting.value == 1)
    }
}
