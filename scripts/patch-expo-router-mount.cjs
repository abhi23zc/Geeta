/* global __dirname */
const fs = require('node:fs');
const path = require('node:path');

const ROUTER_VERSION = '57.0.25';
const ORIGINAL_BLOCK = `    const [lastUnhandledLink, setLastUnhandledLink] = React.useState();
    const { getInitialState } = (0, useLinking_1.useLinking)(refContainer, {
        enabled: isLinkingEnabled,
        prefixes: [],
        ...linking,
    }, setLastUnhandledLink);`;

// Injected inside the container's lazy initializer, not run as a render side effect.
// Keeping the factory in this patch lets regression tests execute the exact code Metro loads.
const DELIVERY_FACTORY = `function createMountedLinkDelivery(deliver, currentPath) {
    let mounted = false;
    let disposed = false;
    let pending = false;
    let pendingValue;
    return {
        notify(value) {
            if (disposed) return;
            if (mounted) deliver(value);
            else { pending = true; pendingValue = value; }
        },
        mount() {
            disposed = false;
            mounted = true;
            if (pending) {
                const value = pendingValue;
                pending = false;
                pendingValue = undefined;
                // A child onReady callback may already have handled this path.
                deliver(value === currentPath() ? undefined : value);
            }
        },
        unmount() {
            mounted = false;
            disposed = true;
            pending = false;
            pendingValue = undefined;
        },
    };
}`;
const PATCHED_BLOCK = `    // Aarambh SDK 57 initial-link mount race: expo/expo#49378.
    const [lastUnhandledLink, setLastUnhandledLink] = React.useState();
    const [mountedLinkDelivery] = React.useState(() => (${DELIVERY_FACTORY})(
        setLastUnhandledLink,
        () => refContainer.current?.getCurrentRoute()?.path
    ));
    React.useEffect(() => {
        mountedLinkDelivery.mount();
        return () => mountedLinkDelivery.unmount();
    }, [mountedLinkDelivery]);
    const { getInitialState } = (0, useLinking_1.useLinking)(refContainer, {
        enabled: isLinkingEnabled,
        prefixes: [],
        ...linking,
    }, mountedLinkDelivery.notify);`;

function patchRouterSource(source, version) {
  if (version !== ROUTER_VERSION) throw Error(`Expo Router mount patch requires ${ROUTER_VERSION}; found ${version}. Review the upstream fix before changing the pinned version.`);
  if (source.includes(PATCHED_BLOCK)) return source;
  if (source.split(ORIGINAL_BLOCK).length !== 2 || source.includes('Aarambh SDK 57 initial-link mount race')) throw Error('Expo Router source has changed; refusing to apply the mount patch.');
  return source.replace(ORIGINAL_BLOCK, PATCHED_BLOCK);
}
function applyRouterPatch() {
  const packageFile = require.resolve('expo-router/package.json', { paths: [path.resolve(__dirname, '..')] });
  const version = JSON.parse(fs.readFileSync(packageFile, 'utf8')).version;
  const target = path.join(path.dirname(packageFile), 'build/react-navigation/native/NavigationContainer.js');
  const original = fs.readFileSync(target, 'utf8'), patched = patchRouterSource(original, version);
  if (patched !== original) fs.writeFileSync(target, patched);
  console.log(`Expo Router ${version}: mount callback patch ${patched === original ? 'already applied' : 'applied'}.`);
}
if (require.main === module) applyRouterPatch();
module.exports = { patchRouterSource, DELIVERY_FACTORY, ORIGINAL_BLOCK, PATCHED_BLOCK };
