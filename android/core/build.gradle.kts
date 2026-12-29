plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.serialization)
}
kotlin { jvmToolchain(17) }
dependencies {
    api(libs.coroutines.core)
    api(libs.serialization.json)
    api(libs.okhttp)
    testImplementation(libs.junit)
    testImplementation(libs.coroutines.test)
}
tasks.test {
    // Set KG_TEST_URL to also run the tests that talk to a real platform server (see android/README.md).
    inputs.property("server", providers.environmentVariable("KG_TEST_URL").orElse(""))
    testLogging { events("passed", "failed", "skipped") }
}
