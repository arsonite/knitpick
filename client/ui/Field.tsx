// Form controls for a phone: 16 px text (iOS zooms into smaller fields), 44 px high, the native pickers

// React imports
import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

// Components
import { Icon } from '@/components/Icon';

interface iLabelProps {
    label?: string;
}

export const Input = ({ className = '', label, ...rest }: InputHTMLAttributes<HTMLInputElement> & iLabelProps) => (
    <label className={`field ${className}`.trim()}>
        {label && <span className='field__label'>{label}</span>}
        <input className='field__control' {...rest} />
    </label>
);

export const Textarea = ({ className = '', label, rows = 3, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & iLabelProps) => (
    <label className={`field ${className}`.trim()}>
        {label && <span className='field__label'>{label}</span>}
        <textarea className='field__control' rows={rows} {...rest} />
    </label>
);

interface iOption {
    disabled?: boolean;
    label: string;
    value: string;
}

/** The select of the device: a wheel on iOS, a list on Android, which no custom dropdown matches on a phone */
export const Select = ({ className = '', label, options, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & iLabelProps & { options: iOption[] }) => (
    <label className={`field field--select ${className}`.trim()}>
        {label && <span className='field__label'>{label}</span>}
        <span className='field__wrap'>
            <select className='field__control' {...rest}>
                {options.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                        {option.label}
                    </option>
                ))}
            </select>
            <Icon name='chevron-down' />
        </span>
    </label>
);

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
