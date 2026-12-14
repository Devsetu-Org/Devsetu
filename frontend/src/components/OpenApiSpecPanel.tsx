import React, { useMemo } from 'react';
import {
  parseOpenApiSpec,
  type OpenApiField,
  type OpenApiOperation,
} from '../utils/openApiSpec';

type Props = {
  yaml: string;
  sourcePath?: string | null;
};

const METHOD_TONE: Record<string, string> = {
  GET: 'is-get',
  POST: 'is-post',
  PUT: 'is-put',
  PATCH: 'is-patch',
  DELETE: 'is-delete',
};

/** Plain prose for Spec UI — drop markdown ticks and leftover Location lines. */
function formatSpecText(raw: string): string {
  let text = (raw || '').replace(/`([^`]+)`/g, '$1');
  text = text.replace(/\s*Also set Location[^.]*\./gi, '');
  text = text.replace(/\s{2,}/g, ' ').trim();
  return text;
}

function FieldList({ fields, empty }: { fields: OpenApiField[]; empty?: string }): JSX.Element {
  if (fields.length === 0) {
    return <p className="openapi-spec-empty">{empty || 'None declared.'}</p>;
  }
  return (
    <ul className="openapi-spec-fields">
      {fields.map((f) => (
        <li key={f.name}>
          <code>{f.name}</code>
          <span className="openapi-spec-field-type">{f.type}</span>
          {f.required ? (
            <span className="openapi-spec-field-req">required</span>
          ) : (
            <span className="openapi-spec-field-opt">optional</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function contentShape(fields: OpenApiField[]): string {
  if (fields.length === 0) return '(empty — no JSON body)';
  const parts = fields.map((f) => {
    const mark = f.required ? '' : '?';
    return `${f.name}${mark}: ${f.type}`;
  });
  return `{ ${parts.join(', ')} }`;
}

function ResponseTemplate({
  label,
  status,
  content,
  headers,
  when,
}: {
  label: string;
  status?: string;
  /** Response JSON body shape — only when the contract declares fields. */
  content?: string;
  headers?: string[];
  /** Plain-language trigger — not a response body field. */
  when?: string;
}): JSX.Element {
  return (
    <div className="openapi-spec-template">
      <p className="openapi-spec-template-label">{label}</p>
      <pre className="openapi-spec-template-block" aria-label={label}>
        <code>
          {'{\n'}
          {status != null ? `  status: ${status}\n` : null}
          {content != null ? `  content: ${content}\n` : null}
          {headers && headers.length > 0
            ? `  headers: { ${headers.join(', ')} }\n`
            : null}
          {'}'}
        </code>
      </pre>
      {when ? (
        <p className="openapi-spec-section-note openapi-spec-when">
          When: {formatSpecText(when)}
        </p>
      ) : null}
    </div>
  );
}

function OperationCard({ op }: { op: OpenApiOperation }): JSX.Element {
  const tone = METHOD_TONE[op.method] || 'is-other';
  const success = op.responses.find((r) => r.code.startsWith('2')) || null;
  const errors = op.responses.filter((r) => !r.code.startsWith('2'));
  const hasRequest = op.requestFields.length > 0 || op.requestRequired;
  const successCode = success?.code || null;
  // Location is no longer part of this lab's contract — hide if an old file still lists it.
  const successHeaders = (success?.headers || []).filter(
    (h) => h.toLowerCase() !== 'location',
  );

  return (
    <details
      className="openapi-spec-op"
      onToggle={(e) => {
        const el = e.currentTarget;
        if (!el.open) return;
        // After the body lays out, keep the expanded card reachable in the brief scroll.
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            const scroller = el.closest('.spark-brief-body') as HTMLElement | null;
            if (!scroller) {
              el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
              return;
            }
            const card = el.getBoundingClientRect();
            const pane = scroller.getBoundingClientRect();
            const pad = 28;
            if (card.height > pane.height - pad * 2) {
              // Tall card: pin its top, rely on panel padding to reach the bottom.
              scroller.scrollBy({ top: card.top - pane.top - 8, behavior: 'smooth' });
            } else if (card.bottom > pane.bottom - pad) {
              scroller.scrollBy({ top: card.bottom - pane.bottom + pad, behavior: 'smooth' });
            } else if (card.top < pane.top + 8) {
              scroller.scrollBy({ top: card.top - pane.top - 8, behavior: 'smooth' });
            }
          });
        });
      }}
    >
      <summary className="openapi-spec-op-head">
        <span className="openapi-spec-op-chevron" aria-hidden="true" />
        <span className={`openapi-spec-method ${tone}`}>{op.method}</span>
        <code className="openapi-spec-path">{op.path}</code>
        {successCode ? (
          <span className="openapi-spec-op-peek">{successCode}</span>
        ) : null}
      </summary>

      <div className="openapi-spec-op-body">
        <p className="openapi-spec-overview">{formatSpecText(op.overview)}</p>

        {op.pathParams.length > 0 ? (
          <section className="openapi-spec-section">
            <h3>Path parameters</h3>
            <FieldList fields={op.pathParams} />
          </section>
        ) : null}

        {hasRequest ? (
          <section className="openapi-spec-section">
            <h3>Request body{op.requestRequired ? ' (required)' : ''}</h3>
            <p className="openapi-spec-section-note">
              Send JSON. Required fields must be present and usable; optional fields may be
              omitted.
            </p>
            <FieldList
              fields={op.requestFields}
              empty="JSON body required; field list not declared in the contract."
            />
            {op.requestFields.length > 0 ? (
              <ResponseTemplate
                label="Request body shape"
                content={contentShape(op.requestFields)}
              />
            ) : null}
          </section>
        ) : (
          <section className="openapi-spec-section">
            <h3>Request body</h3>
            <p className="openapi-spec-empty">No body — path and method are enough.</p>
          </section>
        )}

        <section className="openapi-spec-section">
          <h3>Responses</h3>
          {success ? (
            <>
              <ResponseTemplate
                label="For success"
                status={success.code}
                content={
                  success.code === '204' && success.bodyFields.length === 0
                    ? '(empty — no JSON body)'
                    : contentShape(success.bodyFields)
                }
                headers={successHeaders}
              />
              {success.description ? (
                <p className="openapi-spec-section-note">
                  {formatSpecText(success.description)}
                </p>
              ) : null}
              {success.bodyFields.length > 0 ? (
                <>
                  <p className="openapi-spec-section-note">
                    Content fields (required ones must always be present):
                  </p>
                  <FieldList fields={success.bodyFields} />
                </>
              ) : null}
            </>
          ) : (
            <p className="openapi-spec-empty">No success response declared.</p>
          )}

          {errors.map((r) => (
            <ResponseTemplate
              key={r.code}
              label="For error"
              status={r.code}
              content={
                r.bodyFields.length > 0
                  ? contentShape(r.bodyFields)
                  : '{ error: string }'
              }
              when={r.description || undefined}
            />
          ))}
        </section>
      </div>
    </details>
  );
}

/** Readable OpenAPI view for the brief API Spec tab. */
export default function OpenApiSpecPanel({ yaml, sourcePath }: Props): JSX.Element {
  const spec = useMemo(() => parseOpenApiSpec(yaml), [yaml]);

  if (!spec) {
    return (
      <div className="statement statement--tab openapi-spec-panel">
        <h2>API Spec</h2>
        <hr className="statement-rule" aria-hidden="true" />
        <p className="dim" style={{ fontSize: 13 }}>
          Could not read the OpenAPI contract
          {sourcePath ? ` in ${sourcePath}` : ''}.
        </p>
      </div>
    );
  }

  return (
    <div className="statement statement--tab openapi-spec-panel">
      <h2>API Spec</h2>
      <hr className="statement-rule" aria-hidden="true" />
      <p className="openapi-spec-title">
        {spec.title}
        {spec.version ? <span className="openapi-spec-version">v{spec.version}</span> : null}
      </p>
      {spec.description ? (
        <p className="openapi-spec-desc">{formatSpecText(spec.description)}</p>
      ) : null}
      {sourcePath ? (
        <p className="openapi-spec-source muted">
          From <code>{sourcePath}</code>. Expand each endpoint for request fields, success
          content, and error cases.
        </p>
      ) : null}

      <div className="openapi-spec-ops">
        {spec.operations.map((op) => (
          <OperationCard key={`${op.method}:${op.path}`} op={op} />
        ))}
      </div>
    </div>
  );
}
