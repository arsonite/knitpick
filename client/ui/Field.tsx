// Form controls for a phone: 16 px text (iOS zooms into smaller fields), 44 px high, the native pickers

// React imports
import { useId, useRef } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

// Components
import { Icon } from '@/components/Icon';

interface iLabelProps {
    label?: string;
    /** The x that empties the field, on by default */
    clearable?: boolean;
}

// Types of input that are picked, not typed: an x does not make sense there
const PICKED = new Set(['checkbox', 'color', 'date', 'datetime-local', 'file', 'hidden', 'month', 'radio', 'range', 'time', 'week']);

type tControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Sets the value the way a user would, so the onChange of the field runs with it */
const reset = (control: tControl | null, focus: boolean) => {
    if (!control) {
        return;
    }
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')?.set?.call(control, '');
    control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    if (focus) {
        control.focus();
    }
};

export const ClearButton = ({ onClear }: { onClear: () => void }) => (
    <button
        type='button'
        className='field__clear'
        aria-label='Clear'
        onClick={(event) => {
            event.preventDefault();
            onClear();
        }}
    >
        <Icon name='close' />
    </button>
);

const filled = (value: unknown): boolean => (typeof value === 'string' || typeof value === 'number') && String(value) !== '';

export const Input = ({ className = '', clearable = true, label, ...rest }: InputHTMLAttributes<HTMLInputElement> & iLabelProps) => {
    const control = useRef<HTMLInputElement>(null);
    const clear = clearable && !PICKED.has(rest.type ?? 'text') && !rest.disabled && !rest.readOnly && Boolean(rest.onChange) && filled(rest.value);
    return (
        <label className={`field ${className}`.trim()}>
            {label && <span className='field__label'>{label}</span>}
            <span className='field__wrap field__wrap--clear'>
                <input ref={control} className={`field__control ${clear ? 'field__control--clear' : ''}`.trim()} {...rest} />
                {clear && <ClearButton onClear={() => reset(control.current, true)} />}
            </span>
        </label>
    );
};

export const Textarea = ({ className = '', clearable = true, label, rows = 3, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & iLabelProps) => {
    const control = useRef<HTMLTextAreaElement>(null);
    const clear = clearable && !rest.disabled && !rest.readOnly && Boolean(rest.onChange) && filled(rest.value);
    return (
        <label className={`field ${className}`.trim()}>
            {label && <span className='field__label'>{label}</span>}
            <span className='field__wrap field__wrap--clear'>
                <textarea ref={control} className={`field__control ${clear ? 'field__control--clear' : ''}`.trim()} rows={rows} {...rest} />
                {clear && <ClearButton onClear={() => reset(control.current, true)} />}
            </span>
        </label>
    );
};

interface iOption {
    disabled?: boolean;
    label: string;
    value: string;
}

/** The select of the device: a wheel on iOS, a list on Android, which no custom dropdown matches on a phone. The x is there when it has an empty option. */
export const Select = ({ className = '', clearable = true, label, options, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & iLabelProps & { options: iOption[] }) => {
    const control = useRef<HTMLSelectElement>(null);
    const clear = clearable && !rest.disabled && Boolean(rest.onChange) && filled(rest.value) && options.some((option) => option.value === '' && !option.disabled);
    return (
        <label className={`field field--select ${className}`.trim()}>
            {label && <span className='field__label'>{label}</span>}
            <span className='field__wrap'>
                <select ref={control} className='field__control' {...rest}>
                    {options.map((option) => (
                        <option key={option.value} value={option.value} disabled={option.disabled}>
                            {option.label}
                        </option>
                    ))}
                </select>
                {clear && <ClearButton onClear={() => reset(control.current, false)} />}
                <Icon name='chevron-down' />
            </span>
        </label>
    );
};

interface iSwitchProps {
    checked: boolean;
    description?: string;
    label?: ReactNode;
    onChange: (checked: boolean) => void;
}

export const Switch = ({ checked, description, label, onChange }: iSwitchProps) => {
    const id = useId();
    return (
        <label className='switch' htmlFor={id}>
            {(label || description) && (
                <span className='switch__text'>
                    {label}
                    {description && <small>{description}</small>}
                </span>
            )}
            <input id={id} type='checkbox' role='switch' checked={checked} onChange={(event) => onChange(event.target.checked)} />
            <span className='switch__track' aria-hidden='true' />
        </label>
    );
};

interface iSliderProps {
    formatValue?: (value: number) => string;
    label: string;
    max: number;
    min: number;
    onChange: (value: number) => void;
    step?: number;
    value: number;
}

export const Slider = ({ formatValue = String, label, max, min, onChange, step = 1, value }: iSliderProps) => (
    <label className='slider'>
        <span className='slider__head'>
            {label}
            <b>{formatValue(value)}</b>
        </span>
        <input type='range' min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
);

interface iSegmentedProps<T extends string> {
    label?: string;
    onChange: (value: T) => void;
    options: { label: string; value: T }[];
    value: T;
}

/** A few choices side by side, all in view */
export function Segmented<T extends string>({ label, onChange, options, value }: iSegmentedProps<T>) {
    return (
        <div className='segmented' role='radiogroup' aria-label={label}>
            {options.map((option) => (
                <button key={option.value} type='button' role='radio' aria-checked={option.value === value} className={option.value === value ? 'on' : ''} onClick={() => onChange(option.value)}>
                    {option.label}
                </button>
            ))}
        </div>
    );
}
