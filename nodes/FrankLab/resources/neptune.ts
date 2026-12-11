import type { FrankLabResourceDefinition } from './types';

export const neptuneResource: FrankLabResourceDefinition = {
	moduleName: 'neptune',
	displayName: 'NEPTUNE',
	statusOperation: "getTask",
	operationProperty: {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'textToSpeech',
		displayOptions: { show: { resource: ['neptune'] } },
		options: [
	{
		name: "Get Task",
		value: "getTask",
		action: "Get a TTS task"
	},
	{
		name: "List Voices",
		value: "listVoices",
		action: "List TTS voices"
	},
	{
		name: "Text to Speech",
		value: "textToSpeech",
		action: "Generate speech from text"
	}
		],
	},
	fields: [
	{
		displayName: "Text",
		name: "text",
		type: "string",
		typeOptions: {
			rows: 4
		},
		default: "",
		required: true,
		displayOptions: {
			show: {
				operation: [
					"textToSpeech"
				]
			}
		}
	},
	{
		displayName: "Voice ID",
		name: "voice_id",
		type: "string",
		default: "",
		required: true,
		description: "Voice identifier from List Voices (for example, genshin_vindi2)",
		displayOptions: {
			show: {
				operation: [
					"textToSpeech"
				]
			}
		}
	},
	{
		displayName: "Voice Language",
		name: "voice_language",
		type: "options",
		default: "en",
		description: "Language of the voice preset",
		options: [
			{
				name: "Chinese",
				value: "zh"
			},
			{
				name: "English",
				value: "en"
			}
		],
		displayOptions: {
			show: {
				operation: [
					"textToSpeech"
				]
			}
		}
	},
	{
		displayName: "Voice Speed",
		name: "voice_speed",
		type: "number",
		default: 1,
		description: "Speech speed multiplier (0.8 to 2.0)",
		typeOptions: {
			minValue: 0.8,
			maxValue: 2,
			numberPrecision: 1
		},
		displayOptions: {
			show: {
				operation: [
					"textToSpeech"
				]
			}
		}
	},
	{
		displayName: "Model",
		name: "model",
		type: "string",
		default: "",
		description: "Optional model identifier",
		displayOptions: {
			show: {
				operation: [
					"textToSpeech"
				]
			}
		}
	}
],
};
