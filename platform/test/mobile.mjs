/* Runs a phone app's tests against a real server with a throwaway database of TEST DATA.
     node platform/test/mobile.mjs [gradle tasks]    Android, :core:test when none is named
     node platform/test/mobile.mjs --pictures        Android screenshots, from a database with no test records
     node platform/test/mobile.mjs --ios             iOS, on a Mac with Xcode 16 or later */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { ROOT } from '../../tools/sync.mjs';
import { world, cleanWorld } from './ui.mjs';
import { PASSWORD } from './helpers.mjs';
const pictures = process.argv[2] === '--pictures'; const { t } = await (pictures ? cleanWorld() : world()); const task = pictures ? [':app:testDebugUnitTest', '--tests', '*ScreensTest*', '--rerun-tasks'] : process.argv.slice(2); const cwd = path.join(ROOT, 'android');
const env = { ...process.env, KG_TEST_URL: t.url, KG_TEST_PASSWORD: PASSWORD, ...(pictures && { KG_SHOTS: path.join(ROOT, 'assets/system-snapshots/android') }) }; const win = process.platform === 'win32'; const ios = task[0] === '--ios';
if (ios && process.platform !== 'darwin') { console.error('The iOS app can only be built and tested on a Mac.'); await t.close(); process.exit(2); }
const device = process.env.IOS_DEVICE || 'platform=iOS Simulator,name=iPhone 16';
const run = ios
  ? spawn(`swift test --package-path Core && xcodebuild test -project KolmanGrains.xcodeproj -scheme KolmanGrains -destination '${device}' -resultBundlePath build/screens.xcresult KG_TEST_URL="$KG_TEST_URL" KG_TEST_PASSWORD="$KG_TEST_PASSWORD"`, { cwd: path.join(ROOT, 'ios'), stdio: 'inherit', shell: true, env })
  : spawn(win ? `"${path.join(cwd, 'gradlew.bat')}"` : './gradlew', [...(task.length ? task : [':core:test']), '--console=plain'], { cwd, stdio: 'inherit', shell: win, env });
run.on('exit', async code => { if (t.errors.length) console.log('Server errors:\n' + t.errors.join('\n').slice(0, 3000)); await t.close(); process.exit(code || (t.errors.length ? 1 : 0)); });
