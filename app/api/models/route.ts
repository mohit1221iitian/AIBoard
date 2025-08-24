import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
	try {
		const apiKey = process.env.OPENROUTER_API_KEY;
		if (!apiKey) {
			return new Response(JSON.stringify({ error: "Server missing OPENROUTER_API_KEY" }), {
				status: 500,
				headers: { "content-type": "application/json" },
			});
		}

		const resp = await fetch("https://openrouter.ai/api/v1/models", {
			method: "GET",
			headers: {
				"Authorization": `Bearer ${apiKey}`,
				"HTTP-Referer": req.headers.get("origin") || "http://localhost",
				"X-Title": "AI Compare",
			},
		});

		if (!resp.ok) {
			const text = await resp.text();
			return new Response(JSON.stringify({ error: `HTTP ${resp.status}: ${text}` }), {
				status: resp.status,
				headers: { "content-type": "application/json" },
			});
		}

		const data = await resp.json();
		return new Response(JSON.stringify(data), {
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
