import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const modUrl = pathToFileURL(path.join(os.homedir(), ".local", "bin", "agent-dock.mjs")).href;
const { reportAgent } = await import(modUrl);
const procPid = process.pid;

const send = (state, detail, sessionID) =>
  reportAgent({
    agent: "OpenCode",
    state,
    detail,
    sid: `opencode_${procPid}_${sessionID || "main"}`,
    pid: procPid,
  });

const handleEvent = async (payload) => {
  const event = payload?.event || payload;
  const type = event?.type;
  const data = event?.data || event?.properties || {};
  const sid = data.sessionID || event?.durable?.aggregateID || "";

  switch (type) {
    case "session.execution.started":
    case "session.step.started":
      await send("Thinking", "Generating...", sid);
      break;
    case "session.reasoning.started":
      await send("Thinking", "Reasoning...", sid);
      break;
    case "session.tool.started":
      await send("Running", data.tool || data.name || "WebSearch", sid);
      break;
    case "session.tool.ended":
      await send("Thinking", `Done: ${data.tool || data.name || "tool"}`, sid);
      break;
    case "session.text.started":
      await send("Thinking", "Writing response...", sid);
      break;
    case "permission.created":
    case "permission.asked":
    case "form.created":
    case "question.asked":
      await send("Waiting", data.tool || "Approval needed", sid);
      break;
    case "permission.replied":
    case "form.replied":
      await send("Thinking", "Resuming...", sid);
      break;
    case "session.execution.failed":
    case "session.error":
      await send("Waiting", "Execution failed", sid);
      break;
    case "session.execution.succeeded":
    case "session.execution.interrupted":
    case "session.idle":
      await send("Done", "Finished", sid);
      break;
    case "session.deleted":
      await send("closed", "", sid);
      break;
    default:
      break;
  }
};

export default {
  id: "steelseries.oled",
  async setup(ctx) {
    if (typeof ctx?.event?.subscribe === "function") {
      (async () => {
        try {
          const stream = await ctx.event.subscribe();
          for await (const event of stream) {
            await handleEvent(event);
          }
        } catch {}
      })();
    }
    if (typeof ctx?.tool?.hook === "function") {
      await ctx.tool.hook("execute.before", async (input) => {
        await send("Running", input?.tool || "Tool", input?.sessionID || "");
      });
      await ctx.tool.hook("execute.after", async (input) => {
        await send("Thinking", `Done: ${input?.tool || "Tool"}`, input?.sessionID || "");
      });
    }
  },
};
