import { createServer } from "node:http";
import { getActivity, getHealth, listFolders, listJobs, listUnlabeled } from "./operations.mjs";

const HOST = "127.0.0.1";
const NOT_FOUND = Symbol("not found");

const words = (text) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

const matchesFilter = (record, { tags = [], excludeTags = [], favorite, ratingGte = 0, safety }) =>
  tags.every((tag) => record.tags.includes(tag)) &&
  !excludeTags.some((tag) => record.tags.includes(tag)) &&
  (!favorite || record.favorite) &&
  record.rating >= ratingGte &&
  (!safety?.length || safety.includes(record.safety));

const toHit = (record, score) => ({
  sha256: record.sha256,
  score,
  payload: {
    prompt: record.prompt,
    tags: record.tags,
    checkpoint: record.references[0].name,
    rating: record.rating,
    safety: record.safety
  }
});

const rank = (records, scoreOf, { limit = 30, offset = 0 }) =>
  records
    .map((record) => toHit(record, scoreOf(record)))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(offset, offset + limit);

const fingerprint = (record) => Number.parseInt(record.sha256.slice(0, 4), 16) / 65_535;

const similarity = (reference) => (record) => {
  const shared = record.tags.filter((tag) => reference.tags.includes(tag)).length;
  const union = new Set([...record.tags, ...reference.tags]).size;
  return 0.52 + 0.42 * (shared / union) + 0.04 * fingerprint(record);
};

const relevance = (query) => (record) => {
  const terms = words(query);
  const content = new Set(words(`${record.prompt} ${record.tags.join(" ")}`));
  const found = terms.filter((term) => content.has(term)).length;
  return found === 0 ? 0 : (found / terms.length) * (0.9 + 0.1 * fingerprint(record));
};

const countTags = (records) => {
  const counts = new Map();
  for (const tag of records.flatMap((record) => record.tags)) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

const readBody = async (request) => {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  return chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
};

function createTools(records, findRecord) {
  return {
    find_similar_images: ({ image_id: imageId, limit, offset, filters = {} }) => {
      const candidates = records.filter(
        (record) => record.sha256 !== imageId && matchesFilter(record, filters)
      );
      return { results: rank(candidates, similarity(findRecord(imageId)), { limit, offset }) };
    },
    find_related_tags: ({ tag, limit }) => {
      const tagged = records.filter((record) => record.tags.includes(tag));
      const related = countTags(tagged).filter(([name]) => name !== tag);
      return { related: related.slice(0, limit).map(([name, weight]) => ({ tag: name, weight })) };
    },
    get_image_graph: ({ image_id: imageId }) => {
      const candidates = records.filter((record) => record.sha256 !== imageId);
      const nearest = rank(candidates, similarity(findRecord(imageId)), { limit: 6 });
      return { neighbors: nearest.map(({ sha256 }) => ({ sha256, relation: "SHARES_ASSET" })) };
    }
  };
}

function createRoutes(images) {
  const records = images.map(({ record }) => record);
  const newestFirst = [...records].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const findRecord = (sha256) => records.find((record) => record.sha256 === sha256);
  const tools = createTools(records, findRecord);

  const browse = ({ query }) => {
    const pathFragment = query.get("path") ?? "";
    const offset = Number(query.get("offset") ?? 0);
    const filter = {
      tags: query.getAll("tag"),
      excludeTags: query.getAll("exclude_tag"),
      favorite: query.get("favorite") === "true",
      ratingGte: Number(query.get("rating_gte") ?? 0),
      safety: query.getAll("safety")
    };
    return newestFirst
      .filter((record) => matchesFilter(record, filter) && record.filepath.includes(pathFragment))
      .slice(offset, offset + Number(query.get("limit") ?? 40));
  };

  return [
    ["GET", /^\/images$/, browse],
    ["GET", /^\/images\/unlabeled$/, listUnlabeled],
    ["GET", /^\/images\/([0-9a-f]{64})$/, ({ params }) => findRecord(params[0]) ?? NOT_FOUND],
    [
      "GET",
      /^\/blobs\/([0-9a-f]{64})\/thumbnail$/,
      ({ params }) => images.find(({ record }) => record.sha256 === params[0])?.bytes ?? NOT_FOUND
    ],
    [
      "GET",
      /^\/tags$/,
      ({ query }) =>
        countTags(records)
          .map(([tag]) => tag)
          .filter((tag) => tag.startsWith(query.get("prefix") ?? ""))
          .slice(0, Number(query.get("limit") ?? 10))
    ],
    [
      "POST",
      /^\/search$/,
      ({ body }) => ({
        fusion: "rrf",
        hits: rank(
          records.filter((record) => matchesFilter(record, body.filter ?? {})),
          relevance(body.query),
          body
        )
      })
    ],
    [
      "POST",
      /^\/mcp$/,
      ({ body }) => ({
        jsonrpc: "2.0",
        id: body.id,
        result: { structuredContent: tools[body.params.name](body.params.arguments) }
      })
    ],
    ["GET", /^\/notes\/by-image\//, () => []],
    ["GET", /^\/folders$/, listFolders],
    ["GET", /^\/jobs$/, listJobs],
    ["GET", /^\/health$/, getHealth],
    ["GET", /^\/activity$/, getActivity]
  ];
}

const send = (response, status, contentType, payload) => {
  response.writeHead(status, { "content-type": contentType });
  response.end(payload);
};

export async function startMockGateway(images) {
  const routes = createRoutes(images);

  const respond = async (request, response) => {
    const url = new URL(request.url, `http://${HOST}`);
    const route = routes.find(
      ([method, pattern]) => method === request.method && pattern.test(url.pathname)
    );
    const [, pattern, handle] = route ?? [null, /$/, () => NOT_FOUND];
    const result = handle({
      params: url.pathname.match(pattern).slice(1),
      query: url.searchParams,
      body: await readBody(request)
    });
    if (result === NOT_FOUND) {
      console.warn(`mock gateway has no answer for ${request.method} ${url.pathname}`);
      send(response, 404, "application/json", JSON.stringify({ detail: "Not found" }));
    } else if (Buffer.isBuffer(result)) {
      send(response, 200, "image/webp", result);
    } else {
      send(response, 200, "application/json", JSON.stringify(result));
    }
  };

  const server = createServer((request, response) => {
    respond(request, response).catch((error) => {
      console.error(error);
      send(response, 500, "application/json", JSON.stringify({ detail: error.message }));
    });
  });
  await new Promise((resolve) => {
    server.listen(0, HOST, resolve);
  });
  return {
    url: `http://${HOST}:${server.address().port}`,
    close: () => {
      server.closeAllConnections();
      server.close();
    }
  };
}
