import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import Image from 'next/image';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onBlur?: () => void;
  hint?: string;
  rows?: number;
  type?: 'text' | 'email' | 'url';
  options?: readonly { value: string; label: string }[];
  max?: number;
  required?: boolean;
};

export function Field({
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  hint,
  rows,
  type = 'text',
  options,
  max,
  required,
}: FieldProps) {
  const id = useId();
  const common = {
    id,
    value,
    placeholder,
    required,
    onBlur,
    maxLength: max,
    'aria-describedby': hint ? id + '-hint' : undefined,
  };
  return (
    <div className="edit-field">
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden> *</span>}
      </label>
      {options ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : rows ? (
        <textarea
          {...common}
          rows={rows}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          {...common}
          type={type}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && <small id={id + '-hint'}>{hint}</small>}
    </div>
  );
}

export function ListField({
  value,
  onChange,
  lines = false,
  ...rest
}: Omit<FieldProps, 'value' | 'onChange'> & {
  value: string[];
  onChange: (items: string[]) => void;
  lines?: boolean;
}) {
  const [text, setText] = useState(value.join(lines ? '\n' : ', '));
  return (
    <Field
      {...rest}
      value={text}
      rows={lines ? 4 : 2}
      hint={lines ? 'One entry per line.' : 'Separate entries with commas.'}
      onChange={(raw) => {
        setText(raw);
        onChange(
          raw
            .split(lines ? /\n/ : /[,\n]/)
            .map((item) => item.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="check-field">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

export function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="edit-group">
      <h2>{title}</h2>
      {hint && <p>{hint}</p>}
      <div className="edit-fields">{children}</div>
    </section>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = modal.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      aria-labelledby={id}
      ref={modal}
      className={'editor-dialog' + (wide ? ' wide' : '')}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <button
          className="icon-action"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function Confirm({
  title,
  description,
  action,
  danger = false,
  onConfirm,
  children,
}: {
  title: string;
  description: string;
  action: string;
  danger?: boolean;
  onConfirm: () => void;
  children: (open: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {children(() => setOpen(true))}
      {open && (
        <Modal title={title} onClose={() => setOpen(false)}>
          <p>{description}</p>
          <div className="dialog-actions">
            <button className="action" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              className={'action ' + (danger ? 'danger' : 'primary')}
              onClick={() => {
                setOpen(false);
                onConfirm();
              }}
            >
              {action}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

export type Uploader = (
  file: File,
  onChange: (url: string) => void,
) => Promise<void>;
export function Artwork({
  label,
  url,
  onChange,
  upload,
}: {
  label: string;
  url: string;
  onChange: (url: string) => void;
  upload: Uploader;
}) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="artwork">
      {url ? (
        <Image width={108} height={108} src={url} alt={label} unoptimized />
      ) : (
        <span className="blank-art">
          <ImagePlus />
        </span>
      )}
      <div>
        <div className="art-actions">
          <input
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            ref={file}
            aria-label={label}
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) void upload(selected, onChange);
              e.target.value = '';
            }}
          />
          <button className="action" onClick={() => file.current?.click()}>
            <ImagePlus />
            {url ? 'Replace' : 'Upload'} {label}
          </button>
          {url && (
            <button
              className="icon-action remove"
              onClick={() => onChange('')}
              aria-label={'Remove ' + label}
            >
              <Trash2 />
            </button>
          )}
        </div>
        <small>JPEG, PNG or WebP up to 4 MB</small>
      </div>
    </div>
  );
}

type CollectionProps<T> = {
  name: string;
  items: T[];
  setItems: (items: T[]) => void;
  create: () => T;
  describe: (item: T) => [string, string];
  render: (item: T, change: (patch: Partial<T>) => void) => ReactNode;
  max: number;
  initialIndex?: number;
};

export function Collection<T>({
  name,
  items,
  setItems,
  create,
  describe,
  render,
  max,
  initialIndex = -1,
}: CollectionProps<T>) {
  const [expanded, setExpanded] = useState(initialIndex);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (expanded >= 0)
      editor.current?.closest('section')?.scrollIntoView({ block: 'nearest' });
  }, [expanded]);
  const move = (from: number, to: number) => {
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    setItems(next);
    if (expanded === from) setExpanded(to);
    else if (expanded === to) setExpanded(from);
  };
  return (
    <div className="collection">
      {items.map((item, i) => {
        const [primary, secondary] = describe(item);
        const title = primary || 'New ' + name;
        const open = expanded === i;
        return (
          <section key={i} className="entry" data-open={open}>
            <div className="entry-line">
              <button
                className="entry-select"
                aria-expanded={open}
                onClick={() => setExpanded(open ? -1 : i)}
              >
                <ChevronDown />
                <span>
                  <strong>{title}</strong>
                  {secondary && <small>{secondary}</small>}
                </span>
              </button>
              <button
                className="icon-action"
                onClick={() => move(i, i - 1)}
                disabled={i === 0}
                aria-label={'Move ' + title + ' up'}
                title="Move up"
              >
                <ArrowUp />
              </button>
              <button
                className="icon-action"
                onClick={() => move(i, i + 1)}
                disabled={i === items.length - 1}
                aria-label={'Move ' + title + ' down'}
                title="Move down"
              >
                <ArrowDown />
              </button>
              <Confirm
                title={'Remove ' + name + '?'}
                action="Remove"
                description={
                  '“' +
                  title +
                  '” will be removed from this edit. Save your draft to keep the change.'
                }
                danger
                onConfirm={() => {
                  setItems(items.filter((_, j) => j !== i));
                  if (open) setExpanded(-1);
                  else if (expanded > i) setExpanded(expanded - 1);
                }}
              >
                {(confirm) => (
                  <button
                    className="icon-action remove"
                    aria-label={'Remove ' + title}
                    onClick={confirm}
                    title="Remove"
                  >
                    <Trash2 />
                  </button>
                )}
              </Confirm>
            </div>
            {open && (
              <div className="edit-fields" ref={editor}>
                {render(item, (patch) =>
                  setItems(
                    items.map((entry, j) =>
                      j === i ? { ...entry, ...patch } : entry,
                    ),
                  ),
                )}
                <button className="action done" onClick={() => setExpanded(-1)}>
                  Done
                </button>
              </div>
            )}
          </section>
        );
      })}
      <button
        className="action add"
        disabled={items.length >= max}
        onClick={() => {
          setItems([...items, create()]);
          setExpanded(items.length);
        }}
      >
        <Plus />
        Add {name}
      </button>
    </div>
  );
}
