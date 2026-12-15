/**
 * @license
 * Copyright (C) 2024-2026 Burak Günaydin
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3 of the License.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// CLIP runs in the browser, on the device: the pictures never leave it. The model (about 150 MB, quantized) is downloaded
// from Hugging Face when it is first needed and is kept by the browser after that. The library is only loaded then too.

// Utility
import { cosine, normalize } from '@/tools/vector';

type tProgress = (percent: number) => void;

const MODEL = 'Xenova/clip-vit-base-patch32';
const LOGIT_SCALE = 100; // The temperature CLIP was trained with

type tTransformers = typeof import('@huggingface/transformers');

interface iClip {
    library: tTransformers;
    processor: Awaited<ReturnType<tTransformers['AutoProcessor']['from_pretrained']>>;
    textModel: Awaited<ReturnType<tTransformers['CLIPTextModelWithProjection']['from_pretrained']>>;
    tokenizer: Awaited<ReturnType<tTransformers['AutoTokenizer']['from_pretrained']>>;
    visionModel: Awaited<ReturnType<tTransformers['CLIPVisionModelWithProjection']['from_pretrained']>>;
}

let loading: Promise<iClip> | null = null;
let loaded = false;

/** Tells the files that are downloaded in parallel as one percentage */
const combine = (report?: tProgress) => {
    const files = new Map<string, { loaded: number; total: number }>();
    return (event: { file?: string; loaded?: number; status: string; total?: number }) => {
        if (event.status !== 'progress' || !event.file || !event.total) {
            return;
        }
        files.set(event.file, { loaded: event.loaded ?? 0, total: event.total });
        const all = [...files.values()];
        report?.(Math.round((all.reduce((sum, file) => sum + file.loaded, 0) / all.reduce((sum, file) => sum + file.total, 0)) * 100));
    };
};

const load = (report?: tProgress): Promise<iClip> => {
    loading ??= (async () => {
        const library = await import('@huggingface/transformers');
        library.env.allowLocalModels = false;
        const progress_callback = combine(report);
        const options = { dtype: 'q8' as const, progress_callback };
        const [processor, tokenizer, visionModel, textModel] = await Promise.all([
            library.AutoProcessor.from_pretrained(MODEL, { progress_callback }),
            library.AutoTokenizer.from_pretrained(MODEL, { progress_callback }),
            library.CLIPVisionModelWithProjection.from_pretrained(MODEL, options),
            library.CLIPTextModelWithProjection.from_pretrained(MODEL, options),
        ]);
        loaded = true;
        return { library, processor, textModel, tokenizer, visionModel };
    })().catch((error) => {
        loading = null; // The next try starts again, e.g. when the device is online
        throw error;
    });
    return loading;
};

/** Downloads and starts the model, `report` gets the percentage while it is downloaded. Nothing happens if it is ready. */
const warmUp = async (report?: tProgress): Promise<void> => {
    await load(report);
};

const isReady = (): boolean => loaded;

const toVector = (tensor: { data: ArrayLike<number> }, index: number, size: number): Float32Array => normalize(Array.from(tensor.data).slice(index * size, (index + 1) * size));

/** The vector of a picture (a url or a data URL), the same for pictures that look alike */
const embedImage = async (source: string, report?: tProgress): Promise<Float32Array> => {
    const { library, processor, visionModel } = await load(report);
    const image = await library.RawImage.read(source);
    const inputs = await processor(image);
    const { image_embeds } = await visionModel(inputs);
    return toVector(image_embeds, 0, image_embeds.dims[1]);
};

const textCache = new Map<string, Float32Array>();

/** The vectors of texts, in the same space as the pictures: a text is near the pictures it describes */
const embedTexts = async (texts: string[], report?: tProgress): Promise<Float32Array[]> => {
    const missing = texts.filter((text) => !textCache.has(text));
    if (missing.length) {
        const { textModel, tokenizer } = await load(report);
        const inputs = tokenizer(missing, { padding: true, truncation: true });
        const { text_embeds } = await textModel(inputs);
        const size = text_embeds.dims[1];
        missing.forEach((text, index) => textCache.set(text, toVector(text_embeds, index, size)));
    }
    return texts.map((text) => textCache.get(text) as Float32Array);
};

interface iScore {
    label: string;
    /** 0 to 1, the scores of all labels add up to 1 */
    score: number;
}

/** How likely each label describes the picture, best first. `template` is put around the label, e.g. "a photo of a {label}". */
const classify = async (image: Float32Array, labels: string[], template = 'a photo of a {label}'): Promise<iScore[]> => {
    if (!labels.length) {
        return [];
    }
    const vectors = await embedTexts(labels.map((label) => template.replace('{label}', label)));
    const logits = vectors.map((vector) => cosine(image, vector) * LOGIT_SCALE);
    const top = Math.max(...logits);
    const exp = logits.map((logit) => Math.exp(logit - top));
    const sum = exp.reduce((total, value) => total + value, 0);
    return labels.map((label, index) => ({ label, score: exp[index] / sum })).sort((a, b) => b.score - a.score);
};

/** Looks of a piece that are not a type: the picture is compared to these, the ones that fit best become tags */
const STYLES = ['striped', 'plaid', 'floral', 'plain', 'patterned', 'graphic print', 'denim', 'leather', 'knitted', 'wool', 'cotton', 'sporty', 'formal', 'casual', 'vintage', 'oversized'];

export type { iScore };
export { classify, embedImage, embedTexts, isReady, STYLES, warmUp };
