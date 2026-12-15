import { defineConfig, loadEnv, type Plugin, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import eslint from 'vite-plugin-eslint';
import { resolve } from 'path';

/**
 * Keeps a phone on the page it is on. Behind a proxy (homepie's nginx) or when Safari puts the page to sleep the HMR
 * socket drops now and then, and the vite client answers that by reloading the whole page once the server is back:
 * a white flash, and the outfit that was open is gone. Here the socket is kept busy so it is not dropped for being
 * idle, and when it drops anyway the client connects again instead of reloading.
 */
const steadyHmr = (): Plugin => ({
    name: 'knitpick-steady-hmr',
    apply: 'serve',
    configureServer(server) {
        const beat = setInterval(() => server.ws.send({ type: 'custom', event: 'knitpick:keepalive', data: {} }), 25_000);
        server.httpServer?.on('close', () => clearInterval(beat));
    },
    transform(code, id) {
        if (!id.endsWith('vite/dist/client/client.mjs')) {
            return;
        }
        const reload = 'await waitForSuccessfulPing(protocol, hostAndPath);\n      location.reload();';
        return code.includes(reload) ? code.replace(reload, 'await waitForSuccessfulPing(protocol, hostAndPath);\n      setupWebSocket(protocol, hostAndPath);') : undefined;
    },
});

/** opencv.js asks for fs, path and crypto, but only in node: the browser (and its worker) gets an empty module for them */
const emptyNodeModules = (): Plugin => ({
    name: 'knitpick-empty-node-modules',
    enforce: 'pre',
    resolveId(id, importer) {
        return /^(fs|path|crypto)$/.test(id) && importer?.includes('opencv-js') ? '\0knitpick-empty' : undefined;
    },
    load(id) {
        return id === '\0knitpick-empty' ? 'export default {};' : undefined;
    },
});

// Ports come from .env (see .env.template), the defaults match the app registry of homepie
// (homepie/src/nginx/conf.d/00-homepie-apps.conf)
export const getBaseViteConfig = (): UserConfig => {
    const env = loadEnv(process.env.NODE_ENV ?? 'development', __dirname, '');
    const clientHost = env.KNITPICK_HOST ?? '127.0.0.1';
    const clientPort = Number(env.KNITPICK_CLIENT_PORT ?? 8105);
    const serverPort = Number(env.KNITPICK_PORT ?? 8768);
    // Standalone the app runs on /, set KNITPICK_BASE_PATH=/knitpick/ when homepie publishes it under that path
    const basePath = `/${(env.KNITPICK_BASE_PATH ?? '/').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');

    return {
        base: basePath,
        plugins: [react(), eslint(), steadyHmr()],
        resolve: {
            alias: {
                '@': resolve(__dirname, 'client'),
                '@teatype': resolve(__dirname, '../teatype/ts'),
            },
        },
        css: {
            preprocessorOptions: {
                scss: {
                    // Shared components' SCSS relies on globvars being available everywhere
                    additionalData: (source: string, filename: string) =>
                        filename.includes('globvars')
                            ? source
                            : `@use "${resolve(__dirname, '../teatype/ts/style/globvars').replace(/\\/g, '/')}" as *;\n${source}`,
                },
            },
        },
        // OpenCV runs in a worker; the pre-bundle of the dev server gets the same empty modules
        worker: { format: 'es', plugins: () => [emptyNodeModules()] },
        optimizeDeps: {
            esbuildOptions: {
                plugins: [
                    {
                        name: 'knitpick-node-builtins',
                        setup(build) {
                            build.onResolve({ filter: /^(fs|path|crypto)$/ }, (args) => ({ namespace: 'knitpick-empty', path: args.path }));
                            build.onLoad({ filter: /.*/, namespace: 'knitpick-empty' }, () => ({ contents: 'module.exports = {};', loader: 'js' }));
                        },
                    },
                ],
            },
        },
        server: {
            // Loopback only by default: behind homepie the app is only reachable through its nginx, which handles the login
            host: clientHost,
            port: clientPort,
            strictPort: true,
            open: false,
            allowedHosts: ['localhost', '.homepie.net'],
            // The browser talks to this origin only, the HSDB server (127.0.0.1:<KNITPICK_PORT>) is not exposed
            proxy: {
                [`${basePath}hsdb`]: {
                    target: `http://127.0.0.1:${serverPort}`,
                    changeOrigin: true,
                    rewrite: (path) => `/${path.slice(basePath.length)}`,
                },
            },
        },
    };
};

export default defineConfig(getBaseViteConfig());
