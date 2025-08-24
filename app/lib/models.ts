export type CompareModel = {
	key: string;
	label: string;
	openRouterId: string;
	attribution?: string;
};

export const AVAILABLE_MODELS: CompareModel[] = [
	{
		key: "gpt5",
		label: "ChatGPT",
		openRouterId: "openai/gpt-4o",
		attribution: "OpenAI via OpenRouter",
	},
	{
		key: "claude-4-sonnet",
		label: "Claude",
		openRouterId: "anthropic/claude-3.5-sonnet",
		attribution: "Anthropic via OpenRouter",
	},
	{
		key: "gemini-2.5",
		label: "Gemini",
		openRouterId: "google/gemini-2.5-flash-lite-preview-06-17",
		attribution: "Google via OpenRouter",
	},
	{
		key: "deepseek",
		label: "DeepSeek",
		openRouterId: "deepseek/deepseek-chat",
		attribution: "DeepSeek via OpenRouter",
	},
];

export const DEFAULT_SELECTED_KEYS: string[] = [
	"meta-llama/llama-3.1-405b-instruct:free",
	"mistralai/mistral-nemo:free",
	"google/gemma-2-9b-it:free",
];

export function getModelByKey(key: string): CompareModel | undefined {
	return AVAILABLE_MODELS.find((m) => m.key === key);
}


