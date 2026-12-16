// A picture cut out of its background on the device: look at the result, change how it is cut, and keep it only when it is right

// React imports
import { useCallback, useEffect, useRef, useState } from 'react';

// Components
import { Icon } from '@/components/Icon';
import { Button } from '@/ui/Button';
import { Segmented, Slider } from '@/ui/Field';
import { Sheet } from '@/ui/Sheet';

// Utility
import { alphaWork, compose, findWork, warmUpCrop } from '@/tools/crop';
import type { iCropResult, iWork } from '@/tools/crop';
import { DEFAULT_CROP, LIMITS } from '@/tools/cropParams';
import type { iCropParams, tBackground, tMethod } from '@/tools/cropParams';
import { fileUrl } from '@/tools/files';

interface iCropperProps {
    /** Keeps the cut picture */
    onApply: (result: iCropResult) => void;
    onClose: () => void;
    /** Makes the parameters the default of every crop */
    onDefault: (params: iCropParams) => void;
    params: iCropParams;
    /** The picture: a path of the server or a data URL */
    source: string;
}

type tNumeric = keyof typeof LIMITS;

interface iSlider {
    formatValue?: (value: number) => string;
    key: tNumeric;
    label: string;
    methods: tMethod[];
    step?: number;
}

const MODELS: tMethod[] = ['fast', 'precise'];

const SLIDERS: iSlider[] = [
    { formatValue: (value) => `${value} %`, key: 'cutoff', label: 'Cut-off: higher cuts closer', methods: MODELS },
    { key: 'iterations', label: 'GrabCut rounds', methods: ['classic'] },
    { formatValue: (value) => `${value} %`, key: 'margin', label: 'Border taken as background', methods: ['classic'] },
    { formatValue: (value) => `${value} px`, key: 'tidy', label: 'Remove specks and holes', methods: ['classic'] },
    { formatValue: (value) => `${value} px`, key: 'feather', label: 'Soft edge', methods: ['classic', ...MODELS] },
    { formatValue: (value) => `${value} %`, key: 'padding', label: 'Air around the piece', methods: ['classic', ...MODELS] },
    { formatValue: (value) => `${value} px`, key: 'size', label: 'Working size', methods: ['classic'], step: 40 },
];

const METHODS: { label: string; value: tMethod }[] = [
    { label: 'Fast', value: 'fast' },
    { label: 'Precise', value: 'precise' },
    { label: 'Classic', value: 'classic' },
];

const SOLO: { label: string; value: 'all' | 'solo' }[] = [
    { label: 'Main piece only', value: 'solo' },
    { label: 'Everything found', value: 'all' },
];

const BACKGROUNDS: { label: string; value: tBackground }[] = [
    { label: 'White', value: 'white' },
    { label: 'Transparent', value: 'transparent' },
    { label: 'Keep it', value: 'original' },
];

export const Cropper = ({ onApply, onClose, onDefault, params: initial, source }: iCropperProps) => {
    const [params, setParams] = useState(initial);
    const [result, setResult] = useState<iCropResult | null>(null);
    const [preview, setPreview] = useState('');
    const [state, setState] = useState<'failed' | 'idle' | 'loading' | 'working' | 'done'>('loading');
    const [message, setMessage] = useState('');
    const [open, setOpen] = useState(false);
    const [saved, setSaved] = useState(false);
    const [finished, setFinished] = useState(false);
    const picture = useRef<Promise<Blob> | null>(null);
    const work = useRef<iWork | null>(null);
    // A newer run makes the older one's answer worthless
    const run = useRef(0);

    const loadSource = useCallback(() => {
        picture.current ??= fetch(fileUrl(source)).then((response) => {
            if (!response.ok) {
                throw new Error('The picture cannot be loaded');
            }
            return response.blob();
        });
        return picture.current;
    }, [source]);

    /** `again`: the piece is not looked for again, only put on the background of the parameters */
    const cut = useCallback(
        async (settings: iCropParams, again = false) => {
            const mine = ++run.current;
            setState('working');
            setMessage('');
            try {
                const blob = await loadSource();
                if (!again || !work.current) {
                    work.current = await findWork(blob, settings, (percent) => setMessage(`Getting the model: ${percent}%`));
                }
                const answer = await compose(blob, work.current, settings);
                if (mine === run.current) {
                    setMessage('');
                    setResult(answer);
                    setState('done');
                }
            } catch (error) {
                if (mine === run.current) {
                    setMessage(error instanceof Error ? error.message : 'The picture could not be cut out');
                    setResult(null);
                    setState('failed');
                }
            }
        },
        [loadSource],
    );

    useEffect(() => {
        // A picture that is cut out already (a transparent PNG) only gets another background, it is not cut again
        loadSource()
            .then((blob) => alphaWork(blob))
            .catch(() => null)
            .then((known) => {
                if (known) {
                    work.current = known;
                    setFinished(true);
                    const next = { ...initial, background: 'transparent' as const };
                    setParams(next);
                    void cut(next, true);
                    return;
                }
                if (initial.method === 'classic') {
                    void warmUpCrop();
                }
                // The piece is not cut at once: the parameters can be set first
                setOpen(true);
                setState('idle');
            });
        // Once, the parameters are cut again by hand
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!result) {
            setPreview('');
            return;
        }
        const url = URL.createObjectURL(result.blob);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [result]);

    const set = <K extends keyof iCropParams>(key: K, value: iCropParams[K]) => {
        setParams((current) => ({ ...current, [key]: value }));
        setSaved(false);
    };

    // The background does not change where the piece is: it is put on it at once, without looking for the piece again
    const setBackground = (background: tBackground) => {
        const next = { ...params, background };
        setParams(next);
        setSaved(false);
        if (work.current) {
            void cut(next, true);
        }
    };

    const busy = state === 'loading' || state === 'working';

    return (
        <Sheet
            full
            title='Crop'
            onClose={onClose}
            footer={
                <>
                    <Button onClick={onClose}>Cancel</Button>
                    <span className='grow' />
                    <Button theme='filled' disabled={!result || busy} onClick={() => result && onApply(result)}>
                        Use this
                    </Button>
                </>
            }
        >
            <div className='form crop'>
                <div className='crop__views'>
                    <figure>
                        <img src={fileUrl(source)} alt='Before' />
                        <figcaption>Before</figcaption>
                    </figure>
                    <figure className={result?.transparent ? 'crop__checker' : ''}>
                        {preview && state !== 'failed' && <img src={preview} alt='After' />}
                        {busy && (
                            <span className='crop__busy'>
                                <Icon name='sparkle' size={22} />
                                {state === 'loading' ? 'Getting ready …' : message || 'Cutting out …'}
                            </span>
                        )}
                        {state === 'failed' && <span className='crop__busy'>{message}</span>}
                        {state === 'idle' && <span className='crop__busy'>Set the parameters, then cut the piece out</span>}
                        <figcaption>After{result ? ` · ${result.width}×${result.height}` : ''}</figcaption>
                    </figure>
                </div>

                <div className='crop__actions'>
                    <Button theme={state === 'idle' ? 'filled' : undefined} icon={<Icon name='shuffle' />} disabled={busy} onClick={() => void cut(params, finished)}>
                        {finished ? 'Apply' : state === 'idle' ? 'Cut out' : 'Cut again'}
                    </Button>
                    <Button aria-expanded={open} icon={<Icon name={open ? 'chevron-down' : 'chevron-right'} />} onClick={() => setOpen((value) => !value)}>
                        Parameters
                    </Button>
                </div>

                {open && (
                    <div className='crop__params'>
                        {finished ? (
                            <p className='muted'>This picture is cut out already: choose the background it gets. The original is not kept, so it cannot be cut again.</p>
                        ) : (
                            <Segmented label='Method' value={params.method} options={METHODS} onChange={(value) => set('method', value)} />
                        )}
                        <Segmented
                            label='Background'
                            value={params.background}
                            options={finished ? BACKGROUNDS.filter((item) => item.value !== 'original') : BACKGROUNDS}
                            onChange={setBackground}
                        />
                        {!finished && params.method !== 'classic' && <Segmented label='Pieces' value={params.solo ? 'solo' : 'all'} options={SOLO} onChange={(value) => set('solo', value === 'solo')} />}
                        {SLIDERS.filter((slider) => (finished ? slider.key === 'padding' : slider.methods.includes(params.method))).map((slider) => (
                            <Slider
                                key={slider.key}
                                label={slider.label}
                                formatValue={slider.formatValue}
                                min={LIMITS[slider.key][0]}
                                max={LIMITS[slider.key][1]}
                                step={slider.step}
                                value={params[slider.key]}
                                onChange={(value) => set(slider.key, value)}
                            />
                        ))}
                        <div className='crop__actions'>
                            <Button
                                disabled={saved}
                                onClick={() => {
                                    onDefault(params);
                                    setSaved(true);
                                }}
                            >
                                {saved ? 'Saved as default' : 'Save as default'}
                            </Button>
                            <Button
                                onClick={() => {
                                    setParams(DEFAULT_CROP);
                                    setSaved(false);
                                }}
                            >
                                Factory settings
                            </Button>
                        </div>
                        <p className='muted'>A different setting only changes the next cut: press “Cut again”.</p>
                    </div>
                )}
            </div>
        </Sheet>
    );
};
