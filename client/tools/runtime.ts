// The runtime of the models (onnxruntime) is a wasm file of about 20 MB. By default it is fetched from a CDN, which does not work
// without a connection: here it is part of the app, so the service worker keeps it with the rest.

import ortModule from 'virtual:ort-module';
import ortWasm from '@ort/ort-wasm-simd-threaded.jsep.wasm?url';

interface iEnv {
    allowLocalModels: boolean;
    backends: { onnx: { wasm?: { wasmPaths?: unknown } } };
}

/** Makes the library use the runtime of the app and the files of the model from the net (and the cache of the browser) only */
const localRuntime = (env: iEnv): void => {
    env.allowLocalModels = false;
    if (env.backends.onnx.wasm) {
        env.backends.onnx.wasm.wasmPaths = { mjs: new URL(ortModule, self.location.href).href, wasm: new URL(ortWasm, self.location.href).href };
    }
};

export { localRuntime };
