/**
 * Lightweight OpenAPI 3 extractor for the API Spec brief tab.
 * Enough for TravelBuddy-style contracts; not a full YAML parser.
 */

export type OpenApiField = {
  name: string;
  type: string;
  required: boolean;
};

export type OpenApiResponse = {
  code: string;
  description: string;
  /** Success-body fields when the contract declares them. */
  bodyFields: OpenApiField[];
  /** e.g. Location on 201 create */
  headers: string[];
};

export type OpenApiOperation = {
  path: string;
  method: string;
  summary: string;
  operationId: string;
  /** Plain explanation of what a caller should expect. */
  overview: string;
  pathParams: OpenApiField[];
  requestRequired: boolean;
  requestFields: OpenApiField[];
  responses: OpenApiResponse[];
};

export type OpenApiSpecView = {
  title: string;
  version: string;
  description: string;
  operations: OpenApiOperation[];
};

function indentOf(line: string): number {
  const m = line.match(/^(\s*)/);
  return m ? m[1].length : 0;
}

function unquote(raw: string): string {
  const s = raw.trim();
  if (
    (s.startsWith('"') && s.endsWith('"'))
    || (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

function foldBlock(lines: string[], startIdx: number, baseIndent: number): { text: string; next: number } {
  const parts: string[] = [];
  let i = startIdx;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      parts.push('');
      i += 1;
      continue;
    }
    if (indentOf(line) <= baseIndent) break;
    parts.push(line.trim());
    i += 1;
  }
  return { text: parts.join(' ').replace(/\s+/g, ' ').trim(), next: i };
}

function parseRequiredList(raw: string): string[] {
  const inner = raw.trim().replace(/^\[/, '').replace(/\]$/, '');
  if (!inner.trim()) return [];
  return inner.split(',').map((p) => unquote(p.trim())).filter(Boolean);
}

/**
 * Read top-level object fields under a `schema:` line.
 * Does not flatten nested array item objects (keeps `items: array`).
 */
function parseObjectSchema(
  lines: string[],
  startIdx: number,
  schemaIndent: number,
): { fields: OpenApiField[]; next: number } {
  const required = new Set<string>();
  const props: Array<{ name: string; type: string }> = [];
  let i = startIdx;
  let inProperties = false;
  let propIndent = -1;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const ind = indentOf(line);
    if (!trimmed || trimmed.startsWith('#')) {
      i += 1;
      continue;
    }
    if (ind <= schemaIndent) break;

    // Only honor required: that belongs to this object (not nested item objects).
    if (!inProperties && trimmed.startsWith('required:') && ind <= schemaIndent + 4) {
      const rest = trimmed.slice('required:'.length).trim();
      for (const name of parseRequiredList(rest)) required.add(name);
      i += 1;
      continue;
    }

    if (trimmed === 'properties:') {
      inProperties = true;
      propIndent = ind;
      i += 1;
      continue;
    }

    if (inProperties && ind === propIndent + 2) {
      const colon = trimmed.indexOf(':');
      if (colon > 0) {
        const name = trimmed.slice(0, colon).trim();
        const rest = trimmed.slice(colon + 1).trim();
        let typ = 'object';
        const typeMatch = rest.match(/type:\s*([A-Za-z0-9_]+)/);
        if (typeMatch) typ = typeMatch[1];
        // Peek following lines for type: if this was a multiline property.
        if (!typeMatch && (rest === '' || rest === '>' || rest === '|')) {
          let j = i + 1;
          while (j < lines.length && indentOf(lines[j]) > ind) {
            const t = lines[j].trim();
            const tm = t.match(/^type:\s*([A-Za-z0-9_]+)/);
            if (tm) {
              typ = tm[1];
              break;
            }
            // Stop at nested properties of this field — still one property.
            if (t === 'properties:' || t === 'items:') break;
            j += 1;
          }
        }
        if (name) props.push({ name, type: typ });
        // Skip nested block under this property.
        let j = i + 1;
        while (j < lines.length && indentOf(lines[j]) > ind) j += 1;
        i = j;
        continue;
      }
    }

    if (inProperties && ind <= propIndent) {
      inProperties = false;
      continue;
    }

    i += 1;
  }

  return {
    fields: props.map((p) => ({
      name: p.name,
      type: p.type,
      required: required.has(p.name),
    })),
    next: i,
  };
}

function overviewFor(method: string, path: string, summary: string): string {
  const m = method.toUpperCase();
  if (summary) {
    if (m === 'GET' && path.includes('{')) {
      return `${summary}. On success, return that one resource as JSON. If it is missing, return 404.`;
    }
    if (m === 'GET') {
      return `${summary}. On success, return a JSON object with an items array (empty list is still success).`;
    }
    if (m === 'POST') {
      return `${summary}. On success, return 201 with the created resource in the JSON body.`;
    }
    if (m === 'PATCH') {
      return `${summary}. On success, return 200 with the updated resource in the body.`;
    }
    if (m === 'DELETE') {
      return `${summary}. On success, return 204 with an empty body. If the resource is missing, return 404.`;
    }
    return summary;
  }
  return `${m} ${path}`;
}

const HTTP_METHODS = new Set([
  'get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace',
]);

/** Parse planted OpenAPI YAML into a readable operation list. */
export function parseOpenApiSpec(yaml: string): OpenApiSpecView | null {
  if (!yaml || !yaml.trim()) return null;
  const lines = yaml.replace(/\r\n/g, '\n').split('\n');

  let title = 'API';
  let version = '';
  let description = '';
  const operations: OpenApiOperation[] = [];

  let i = 0;
  let inInfo = false;
  let inPaths = false;
  let currentPath = '';
  let currentMethod = '';
  let currentSummary = '';
  let currentOpId = '';
  let currentPathParams: OpenApiField[] = [];
  let currentRequestRequired = false;
  let currentRequestFields: OpenApiField[] = [];
  let currentResponses: OpenApiResponse[] = [];
  let inResponses = false;
  let inRequestBody = false;
  let inParameters = false;
  let responseCode = '';
  let responseIndent = 0;
  let responseDesc = '';
  let responseHeaders: string[] = [];
  let responseFields: OpenApiField[] = [];
  let inResponseHeaders = false;

  const flushResponse = (): void => {
    if (!responseCode) return;
    const headers = [...new Set(responseHeaders)];
    currentResponses.push({
      code: responseCode,
      description: responseDesc,
      bodyFields: responseFields,
      headers,
    });
    responseCode = '';
    responseDesc = '';
    responseHeaders = [];
    responseFields = [];
    inResponseHeaders = false;
  };

  const flushOp = (): void => {
    if (!currentPath || !currentMethod) return;
    flushResponse();
    const method = currentMethod.toUpperCase();
    operations.push({
      path: currentPath,
      method,
      summary: currentSummary,
      operationId: currentOpId,
      overview: overviewFor(method, currentPath, currentSummary),
      pathParams: currentPathParams,
      requestRequired: currentRequestRequired,
      requestFields: currentRequestFields,
      responses: currentResponses,
    });
    currentMethod = '';
    currentSummary = '';
    currentOpId = '';
    currentPathParams = [];
    currentRequestRequired = false;
    currentRequestFields = [];
    currentResponses = [];
    inResponses = false;
    inRequestBody = false;
    inParameters = false;
    responseCode = '';
    responseDesc = '';
    responseHeaders = [];
    responseFields = [];
    inResponseHeaders = false;
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const ind = indentOf(line);

    if (!trimmed || trimmed.startsWith('#')) {
      i += 1;
      continue;
    }

    if (trimmed === 'info:') {
      inInfo = true;
      inPaths = false;
      i += 1;
      continue;
    }
    if (trimmed === 'paths:') {
      flushOp();
      inInfo = false;
      inPaths = true;
      currentPath = '';
      i += 1;
      continue;
    }
    if (trimmed.startsWith('components:') || trimmed.startsWith('tags:')) {
      flushOp();
      inInfo = false;
      inPaths = false;
      i += 1;
      continue;
    }

    if (inInfo && ind >= 2) {
      if (trimmed.startsWith('title:')) {
        title = unquote(trimmed.slice('title:'.length));
      } else if (trimmed.startsWith('version:')) {
        version = unquote(trimmed.slice('version:'.length));
      } else if (trimmed.startsWith('description:')) {
        const rest = trimmed.slice('description:'.length).trim();
        if (rest === '>' || rest === '|' || rest === '') {
          const folded = foldBlock(lines, i + 1, ind);
          description = folded.text;
          i = folded.next;
          continue;
        }
        description = unquote(rest);
      }
      i += 1;
      continue;
    }

    if (!inPaths) {
      i += 1;
      continue;
    }

    if (ind === 2 && trimmed.startsWith('/') && trimmed.endsWith(':')) {
      flushOp();
      currentPath = trimmed.slice(0, -1);
      i += 1;
      continue;
    }

    if (ind === 4 && trimmed.endsWith(':')) {
      const method = trimmed.slice(0, -1).toLowerCase();
      if (HTTP_METHODS.has(method)) {
        flushOp();
        currentMethod = method;
        i += 1;
        continue;
      }
    }

    if (!currentMethod) {
      i += 1;
      continue;
    }

    if (ind === 6 && trimmed.startsWith('summary:')) {
      currentSummary = unquote(trimmed.slice('summary:'.length));
      i += 1;
      continue;
    }
    if (ind === 6 && trimmed.startsWith('operationId:')) {
      currentOpId = unquote(trimmed.slice('operationId:'.length));
      i += 1;
      continue;
    }
    if (ind === 6 && trimmed === 'parameters:') {
      inParameters = true;
      inRequestBody = false;
      inResponses = false;
      i += 1;
      continue;
    }
    if (ind === 6 && trimmed === 'requestBody:') {
      flushResponse();
      inRequestBody = true;
      inParameters = false;
      inResponses = false;
      i += 1;
      continue;
    }
    if (ind === 6 && trimmed === 'responses:') {
      flushResponse();
      inResponses = true;
      inRequestBody = false;
      inParameters = false;
      i += 1;
      continue;
    }

    if (inParameters && ind >= 8) {
      if (trimmed.startsWith('- name:') || trimmed.startsWith('name:')) {
        const name = unquote(trimmed.replace(/^-?\s*name:/, ''));
        let required = false;
        let typ = 'string';
        let j = i + 1;
        while (j < lines.length) {
          const t = lines[j].trim();
          const d = indentOf(lines[j]);
          if (!t) {
            j += 1;
            continue;
          }
          if (d <= ind && (t.startsWith('- ') || d <= 6)) break;
          if (t.startsWith('required:')) required = /true/i.test(t);
          if (t.startsWith('type:')) typ = unquote(t.slice('type:'.length));
          j += 1;
        }
        if (name) currentPathParams.push({ name, type: typ, required });
      }
      if (ind === 6) {
        inParameters = false;
        continue;
      }
      i += 1;
      continue;
    }

    if (inRequestBody) {
      if (trimmed.startsWith('required:') && ind <= 8) {
        currentRequestRequired = /true/i.test(trimmed);
        i += 1;
        continue;
      }
      if (trimmed === 'schema:') {
        const parsed = parseObjectSchema(lines, i + 1, ind);
        currentRequestFields = parsed.fields;
        i = parsed.next;
        continue;
      }
      if (ind === 6) {
        inRequestBody = false;
        continue;
      }
      i += 1;
      continue;
    }

    if (inResponses && ind === 8 && /^["']?\d{3}["']?:/.test(trimmed)) {
      flushResponse();
      const colon = trimmed.indexOf(':');
      responseCode = unquote(trimmed.slice(0, colon));
      responseIndent = ind;
      inResponseHeaders = false;
      i += 1;
      continue;
    }

    if (inResponses && responseCode && ind > responseIndent) {
      // Direct description under the status code (not under headers).
      if (trimmed.startsWith('description:') && ind === responseIndent + 2) {
        const rest = trimmed.slice('description:'.length).trim();
        if (rest === '>' || rest === '|' || rest === '') {
          const folded = foldBlock(lines, i + 1, ind);
          responseDesc = folded.text;
          i = folded.next;
          continue;
        }
        responseDesc = unquote(rest);
        i += 1;
        continue;
      }

      if (trimmed === 'headers:' && ind === responseIndent + 2) {
        inResponseHeaders = true;
        i += 1;
        continue;
      }

      if (inResponseHeaders) {
        if (ind === responseIndent + 4 && trimmed.endsWith(':')) {
          responseHeaders.push(trimmed.slice(0, -1));
          // Skip the header schema/description block.
          let j = i + 1;
          while (j < lines.length && indentOf(lines[j]) > ind) j += 1;
          i = j;
          continue;
        }
        if (ind <= responseIndent + 2 && trimmed !== 'headers:') {
          inResponseHeaders = false;
          // fall through to content/schema handling
        } else {
          i += 1;
          continue;
        }
      }

      if (trimmed === 'schema:') {
        const parsed = parseObjectSchema(lines, i + 1, ind);
        responseFields = parsed.fields;
        i = parsed.next;
        continue;
      }

      i += 1;
      continue;
    }

    if (inResponses && responseCode && ind <= responseIndent) {
      flushResponse();
      continue;
    }

    i += 1;
  }

  flushOp();
  if (operations.length === 0 && !title) return null;
  return { title, version, description, operations };
}

export function findOpenApiPath(files: Record<string, string>): string | null {
  const keys = Object.keys(files || {}).sort();
  const hit = keys.find((p) => /(^|\/)openapi\.(ya?ml)$/i.test(p));
  return hit || null;
}
