package com.kolmangrains.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.kolmangrains.core.ApiException
import com.kolmangrains.core.Kolman

class MainActivity : ComponentActivity() {
    private var wanted by mutableStateOf<String?>(null)
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen(); super.onCreate(savedInstanceState); enableEdgeToEdge()
        if (savedInstanceState == null) wanted = intent.getStringExtra("open")
        setContent { KolmanTheme { Shell(wanted) { wanted = null } } }
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); wanted = intent.getStringExtra("open") }
}

/** What every screen needs: the app's data, a way to move, and a way back. */
class Nav(val k: Kolman, private val c: NavHostController) {
    fun to(route: String) = c.navigate(route) { launchSingleTop = true }
    val back: () -> Unit = { if (!c.popBackStack()) tab("home") }
    fun tab(route: String) = c.navigate(route) { popUpTo(c.graph.findStartDestination().id) { saveState = true }; launchSingleTop = true; restoreState = true }
    /** Forgets every open screen, so nothing of one person's is left for the next. */
    fun reset(route: String) = c.navigate(route) { popUpTo(c.graph.id) { inclusive = true }; launchSingleTop = true }
    fun replace(route: String) { c.popBackStack(); to(route) }
    /** Links in notices and on the dashboard use the website's paths, such as tickets/4 or leads?owner_id=null. */
    fun link(link: String) {
        val path = link.substringBefore('?'); val key = path.substringBefore('/'); val id = path.substringAfter('/', "").toIntOrNull(); val filter = link.substringAfter('?', "")
        when { k.user.value?.isCustomer == true -> to(if (id == null || key !in setOf("quotations", "orders", "tickets")) key else "$key/$id"); id != null -> to("record/$key/$id"); else -> to("records/${if (key == "calendar") "calendar_entries" else key}?filter=${android.net.Uri.encode(filter)}") }
    }
}
private data class Tab(val route: String, val label: String, val icon: Int)

@Composable fun Shell(wanted: String? = null, onOpened: () -> Unit = {}) {
    val app = LocalContext.current.app; val k = app.kolman; val c = rememberNavController(); val nav = remember(c) { Nav(k, c) }
    val user by k.user.collectAsStateWithLifecycle(); val waiting by k.waiting.collectAsStateWithLifecycle(); val at by c.currentBackStackEntryAsState()
    val tabs = listOf(Tab("home", "Home", R.drawable.ic_home), Tab("products", "Products", R.drawable.ic_sack), Tab("guides", "Guides", R.drawable.ic_guide), if (user?.isCustomer == false) Tab("account", "Work", R.drawable.ic_work) else Tab("account", "Account", R.drawable.ic_person))
    var who by remember { mutableStateOf(user?.id) }
    LaunchedEffect(user?.id) { if (who != null && who != user?.id) { nav.reset("home"); nav.tab("account"); if (user == null) toast(app, "You are signed out.") }; who = user?.id }
    LaunchedEffect(Unit) { try { k.refreshUser() } catch (_: ApiException) { }; if (k.outbox().isNotEmpty()) app.sendWhenOnline() }
    LaunchedEffect(waiting) { if (waiting > 0) app.sendWhenOnline() }
    LaunchedEffect(wanted) { if (wanted == "notices" && k.user.value != null) { nav.tab("account"); nav.to("notices") }; if (wanted != null) onOpened() }
    var tab by remember { mutableStateOf("home") }; at?.destination?.route?.let { r -> if (tabs.any { it.route == r }) tab = r }
    Scaffold(bottomBar = {
        Column { HorizontalDivider(color = Line); NavigationBar(containerColor = Color.White, tonalElevation = 0.dp) { for (t in tabs) NavigationBarItem(tab == t.route, { if (at?.destination?.route != t.route) { if (tab == t.route) c.popBackStack(t.route, false) else nav.tab(t.route) } }, { Icon(painterResource(t.icon), null) }, label = { Text(t.label) }, colors = NavigationBarItemDefaults.colors(selectedIconColor = Green, selectedTextColor = Green, indicatorColor = Tint, unselectedIconColor = InkSoft, unselectedTextColor = InkSoft)) } }
    }, containerColor = Color.White) { pad ->
        NavHost(c, "home", Modifier.padding(pad).consumeWindowInsets(pad)) {
            val id = listOf(navArgument("id") { type = NavType.IntType }); fun optional(vararg n: String) = n.map { navArgument(it) { defaultValue = "" } }
            composable("home") { HomeScreen(nav) }
            composable("products") { ProductsScreen(nav) }
            composable("range/{slug}") { RangeScreen(nav, it.arguments!!.getString("slug")!!) }
            composable("product/{slug}") { ProductScreen(nav, it.arguments!!.getString("slug")!!) }
            composable("guides") { GuidesScreen(nav) }
            composable("guide/{slug}") { GuideScreen(nav, it.arguments!!.getString("slug")!!) }
            composable("enquiry?interest={interest}&subject={subject}&about={about}", optional("interest", "subject", "about")) { val a = it.arguments!!; EnquiryScreen(nav, a.getString("interest")!!, a.getString("subject")!!, a.getString("about")!!) }
            composable("account") { when (user?.isCustomer) { null -> SignInScreen(nav); true -> AccountScreen(nav); false -> WorkScreen(nav) } }
            composable("register") { RegisterScreen(nav) }
            composable("forgot") { ForgotScreen(nav) }
            composable("quotations") { QuotationsScreen(nav) }
            composable("quotations/{id}", id) { QuotationScreen(nav, it.arguments!!.getInt("id")) }
            composable("orders") { OrdersScreen(nav) }
            composable("orders/{id}", id) { OrderScreen(nav, it.arguments!!.getInt("id")) }
            composable("tickets") { TicketsScreen(nav) }
            composable("tickets/{id}", id) { TicketScreen(nav, it.arguments!!.getInt("id")) }
            composable("new_ticket") { NewTicketScreen(nav) }
            composable("enquiries") { EnquiriesScreen(nav) }
            composable("documents") { DocumentsScreen(nav) }
            composable("notices") { NoticesScreen(nav) }
            composable("settings") { SettingsScreen(nav) }
            composable("records/{key}?filter={filter}", optional("filter")) { RecordsScreen(nav, it.arguments!!.getString("key")!!, it.arguments!!.getString("filter")!!) }
            composable("record/{key}/{id}", id) { RecordScreen(nav, it.arguments!!.getString("key")!!, it.arguments!!.getInt("id")) }
        }
    }
}
