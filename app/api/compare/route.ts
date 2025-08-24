import { NextRequest } from "next/server";
import { getModelByKey, type CompareModel } from "@/app/lib/models";

type CompareRequestBody = {
	prompt: string;
	modelKeys: string[]; // can be known keys or raw OpenRouter IDs
	maxTokens?: number;
	temperature?: number;
};

type ModelResult = {
	key: string; // echo back provided key/id
	label: string;
	output?: string;
	error?: string;
};

function labelFromModelId(modelId: string): string {
	// Produce a compact human label from an OpenRouter model id like "openai/gpt-4o"
	try {
		const parts = modelId.split("/");
		if (parts.length >= 2) {
			const vendor = parts[0];
			const name = parts[1]
				.replace(/[-_]/g, " ")
				.replace(/\b([a-z])/g, (m) => m.toUpperCase());
			const vendorPretty = vendor
				.replace(/\b([a-z])/g, (m) => m.toUpperCase());
			return `${vendorPretty}: ${name}`;
		}
		return modelId;
	} catch {
		return modelId;
	}
}

export async function POST(req: NextRequest) {
	try {
		const body = (await req.json()) as CompareRequestBody;
		const prompt = (body?.prompt || "").trim();
		const modelKeys = Array.isArray(body?.modelKeys) ? body.modelKeys : [];
		const temperature = typeof body?.temperature === "number" ? body.temperature : 0.7;
		const maxTokens = typeof body?.maxTokens === "number" ? body.maxTokens : 800;

		if (!prompt) {
			return new Response(JSON.stringify({ error: "Prompt is required" }), {
				status: 400,
				headers: { "content-type": "application/json" },
			});
		}
		if (modelKeys.length === 0) {
			return new Response(JSON.stringify({ error: "At least one model must be selected" }), {
				status: 400,
				headers: { "content-type": "application/json" },
			});
		}

		const apiKey = process.env.OPENROUTER_API_KEY;
		if (!apiKey) {
			return new Response(JSON.stringify({ error: "Server missing OPENROUTER_API_KEY" }), {
				status: 500,
				headers: { "content-type": "application/json" },
			});
		}

		// Resolve provided entries into OpenRouter model IDs and labels
		const selected = modelKeys.map((keyOrId) => {
			const known: CompareModel | undefined = getModelByKey(keyOrId);
			if (known) {
				return { key: known.key, label: known.label, openRouterId: known.openRouterId };
			}
			// assume raw id
			return { key: keyOrId, label: labelFromModelId(keyOrId), openRouterId: keyOrId };
		});

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 60_000);

		const requests = selected.map(async (model): Promise<ModelResult> => {
			try {
				const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"Authorization": `Bearer ${apiKey}`,
						"HTTP-Referer": req.headers.get("origin") || "http://localhost",
						"X-Title": "AI Compare",
					},
					body: JSON.stringify({
						model: model.openRouterId,
						messages: [
							{ role: "system", content: "You are a helpful assistant." },
							{ role: "user", content: prompt },
						],
						max_tokens: maxTokens,
						temperature,
					}),
					signal: controller.signal,
				});
				if (!resp.ok) {
					const text = await resp.text();
					return { key: model.key, label: model.label, error: `HTTP ${resp.status}: ${text}` };
				}
				const data = await resp.json();
				const output: string | undefined = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text;
				return { key: model.key, label: model.label, output: output ?? "" };
			} catch (err: unknown) {
				const message = err instanceof Error ? err.message : "Unknown error";
				return { key: model.key, label: model.label, error: message };
			}
		});

		const results = await Promise.all(requests);
		clearTimeout(timeout);

		return new Response(JSON.stringify({ results }), {
			status: 200,
			headers: { "content-type": "application/json" },
		});
	} catch (e: unknown) {
		const message = e instanceof Error ? e.message : "Unexpected error";
		return new Response(JSON.stringify({ error: message }), {
			status: 500,
			headers: { "content-type": "application/json" },
		});
	}
}


