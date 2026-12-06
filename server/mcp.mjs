import {
  apiVersion,
  complete,
  describe,
  faults,
  json,
  limited,
  limits,
  lookup,
  read,
  store,
} from "./api.mjs";
import { chartSchema, protocolVersions, summary } from "./content.mjs";

// A stateless Model Context Protocol server over Streamable HTTP: one JSON answer per POST.
const tools = [
  {
    name: "create_chart",
    title: "Create a benchmark chart",
    description:
      "Render a bouncing-ball benchmark chart and return its share link with links to the video, GIF, PNG and SVG. Each row is a ball that crosses a track at the speed of its value. The first row is the baseline. The same chart always returns the same link.",
    inputSchema: chartSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_chart",
    title: "Read a benchmark chart",
    description:
      "Return the settings behind a chart and the links to its page, video, GIF, PNG and SVG.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: {
        id: {
          type: "string",
          description:
            "A share link, or the 64 hex characters at the end of one.",
        },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const result = (value, isError = false) => ({
  content: [
    {
      type: "text",
      text: typeof value === "string" ? value : JSON.stringify(value, null, 2),
    },
  ],
  ...(typeof value === "object" && { structuredContent: value }),
  isError,
});

async function call(request, env, origin, name, args) {
  if (name === "create_chart") {
    const refused = await limited(request, env, origin, limits.create);
    if (refused)
      return result(
        `Too many charts from this address. Wait ${limits.create.window} seconds and call the tool again.`,
        true,
      );
    const input = complete(args);
    const errors = faults(input);
    if (errors.length)
      return result(
        "The chart is not valid. " +
          errors
            .map((e) => (e.field ? e.field + ": " : "") + e.message)
            .join(" "),
        true,
      );
    const { id, chart } = await store(env.CHARTS, input);
    return result(describe(origin, id, chart));
  }
  if (name === "get_chart") {
    const id = String(args?.id ?? "").match(/[0-9a-f]{64}/)?.[0];
    const chart = await lookup(env.CHARTS, id);
    return chart
      ? result(describe(origin, id, chart))
      : result(
          "No chart has this id. Pass a share link or its last 64 hex characters, or make the chart with create_chart.",
          true,
        );
  }
  return null;
}

const reply = (id, body) => json({ jsonrpc: "2.0", id: id ?? null, ...body });
const failure = (id, code, message) => {
  const response = reply(id, { error: { code, message } });
  response.headers.set("content-type", "application/json; charset=utf-8");
  return response;
};

export async function mcp(request, env, origin) {
  if (request.method !== "POST")
    return new Response(
      `This is the Dicken Balls MCP server. Connect a Streamable HTTP client with POST. Tools: create_chart, get_chart. Guide: ${origin}/docs#mcp-server\n`,
      {
        status: 405,
        headers: {
          allow: "POST, OPTIONS",
          "content-type": "text/plain; charset=utf-8",
          "access-control-allow-origin": "*",
        },
      },
    );
  const body = await read(request, 32768);
  const message = body.value;
  if (body.status) return failure(null, -32700, "Parse error");
  if (
    !message ||
    Array.isArray(message) ||
    message.jsonrpc !== "2.0" ||
    typeof message.method !== "string"
  )
    return failure(message?.id, -32600, "Invalid Request");
  const { id, method, params } = message;
  // Notifications get no answer.
  if (id === undefined)
    return new Response(null, {
      status: 202,
      headers: { "access-control-allow-origin": "*" },
    });
  if (method === "initialize")
    return reply(id, {
      result: {
        protocolVersion: protocolVersions.includes(params?.protocolVersion)
          ? params.protocolVersion
          : protocolVersions[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: "dicken-balls",
          title: "Dicken Balls",
          version: apiVersion,
          websiteUrl: origin + "/",
        },
        instructions:
          summary +
          " Use create_chart when someone wants to show how much faster one thing is than another, then give them the url it returns.",
      },
    });
  if (method === "ping") return reply(id, { result: {} });
  if (method === "tools/list") return reply(id, { result: { tools } });
  if (method === "tools/call") {
    const outcome = await call(
      request,
      env,
      origin,
      params?.name,
      params?.arguments,
    );
    return outcome
      ? reply(id, { result: outcome })
      : failure(id, -32602, `Unknown tool: ${params?.name}`);
  }
  return failure(id, -32601, `Method not found: ${method}`);
}
