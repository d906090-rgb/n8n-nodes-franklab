import type { INodeProperties } from 'n8n-workflow';
import type { FrankLabResourceDefinition } from './types';

function seed15Display(...modes: string[]): INodeProperties['displayOptions'] {
	return { show: { operation: ['seedAudio15'], ...(modes.length ? { seed15Mode: modes } : {}) } };
}

export const volnaResource: FrankLabResourceDefinition = {
	moduleName: 'volna',
	displayName: 'VOLNA',
	statusOperation: {
	default: "getTask",
	dubbing: "getDubbing"
},
	operationProperty: {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'textToSpeech',
		displayOptions: { show: { resource: ['volna'] } },
		options: [
	{
		name: "Audio Isolation",
		value: "audioIsolation",
		action: "Audio isolation an audio"
	},
	{
		name: "Create Dubbing",
		value: "dubbing",
		action: "Create a dubbing job"
	},
	{
		name: "Get Dubbing Status",
		value: "getDubbing",
		action: "Get dubbing status"
	},
	{
		name: "Get Task",
		value: "getTask",
		action: "Get task a task"
	},
	{
		name: "Get Usage",
		value: "usage",
		action: "Get audio usage"
	},
	{
		name: "Google 3.1 TTS",
		value: "googleTts",
		action: "Generate google 3 1 tts audio"
	},
	{
		name: "Google 3.8 Flash Lite TTS",
		value: "googleTts38FlashLite",
		action: "Generate google 3 8 flash lite tts audio"
	},
	{
		name: "Google 3.8 TTS",
		value: "googleTts38",
		action: "Generate google 3 8 tts audio"
	},
	{
		name: "Google Speech to Text",
		value: "googleTranscribe",
		action: "Transcribe audio with google gemini 3 5"
	},
	{
		name: "List ElevenLabs Voices (RPC)",
		value: "listElevenLabsVoicesRpc",
		action: "List eleven labs voices via rpc"
	},
	{
		name: "List Google Voices (RPC)",
		value: "listGoogleVoicesRpc",
		action: "List google gemini voices via rpc"
	},
	{
		name: "List Models",
		value: "listModels",
		action: "List models a model"
	},
	{
		name: "List Voices",
		value: "listVoices",
		action: "List voices a voice"
	},
	{
		name: "List xAI Voices",
		value: "xaiVoiceList",
		action: "List x ai voices via volna"
	},
	{
		name: "List xAI Voices (RPC)",
		value: "listXaiVoicesRpc",
		action: "List x ai voices via rpc"
	},
	{
		name: "Save Designed Voice",
		value: "voiceDesignSave",
		action: "Save designed voice a voice"
	},
	{
		name: "Seed Audio 1.0",
		value: "seedAudio",
		action: "Generate audio with byte plus seed audio 1 0"
	},
	{
		name: "Seed Audio 1.5",
		value: "seedAudio15",
		action: "Generate or separate audio tracks"
	},
	{
		name: "Sound Effect",
		value: "soundEffect",
		action: "Sound effect an audio"
	},
	{
		name: "Speech to Text (ElevenLabs)",
		value: "transcribe",
		action: "Transcribe audio with eleven labs"
	},
	{
		name: "Text to Dialogue",
		value: "textToDialogue",
		action: "Generate dialogue audio"
	},
	{
		name: "Text to Speech",
		value: "textToSpeech",
		action: "Generate speech with eleven labs"
	},
	{
		name: "Text to Speech Turbo",
		value: "textToSpeechTurbo",
		action: "Generate turbo speech audio"
	},
	{
		name: "Text to Speech V4",
		value: "textToSpeechV4",
		action: "Generate speech with eleven labs v4"
	},
	{
		name: "Text to Speech V4 Turbo",
		value: "textToSpeechV4Turbo",
		action: "Generate speech with eleven labs v4 turbo"
	},
	{
		name: "Voice Clone",
		value: "voiceClone",
		action: "Voice clone a voice"
	},
	{
		name: "Voice Design",
		value: "voiceDesign",
		action: "Voice design a voice"
	},
	{
		name: "xAI Grok Speech to Text",
		value: "xaiTranscribe",
		action: "Transcribe audio with x ai grok"
	},
	{
		name: "xAI Grok TTS",
		value: "xaiTts",
		action: "Generate speech with x ai grok tts"
	}
		],
	},
	fields: [
	{
		displayName: 'Audio Task',
		name: 'seed15Mode',
		type: 'options',
		default: 'text',
		displayOptions: seed15Display(),
		options: [
			{ name: 'Audio From References', value: 'reference' },
			{ name: 'Audio From Text', value: 'text' },
			{ name: 'Native Content in Additional JSON', value: 'native' },
			{ name: 'Separate Audio Tracks', value: 'separation' },
			{ name: 'Translate and Dub Video', value: 'dubbing' },
		],
	},
	{
		displayName: 'Prompt', name: 'seed15Prompt', type: 'string', default: '', required: true,
		typeOptions: { rows: 4 }, displayOptions: seed15Display('text', 'reference', 'separation'),
		description: 'Describe the audio to generate or the tracks to separate',
	},
	{
		displayName: 'Reference Audio URLs', name: 'seed15AudioRefs', type: 'string', default: [],
		typeOptions: { multipleValues: true }, displayOptions: seed15Display('reference'),
		description: 'Up to six reference clips, supplied as public HTTPS URLs',
	},
	{
		displayName: 'Reference Image URL', name: 'seed15Image', type: 'string', default: '',
		displayOptions: seed15Display('reference'), description: 'Use an image alone with the prompt',
	},
	{
		displayName: 'Video URL', name: 'seed15Video', type: 'string', default: '',
		displayOptions: seed15Display('reference', 'dubbing'),
	},
	{
		displayName: 'Source Audio URL', name: 'seed15Separate', type: 'string', default: '', required: true,
		displayOptions: seed15Display('separation'),
	},
	{
		displayName: 'Target Language', name: 'seed15Language', type: 'string', default: 'en', required: true,
		displayOptions: seed15Display('dubbing'), description: 'Language code such as en, ru, es-ES, or pt-BR',
	},
	{
		displayName: 'Audio Format', name: 'seed15Format', type: 'options', default: '',
		displayOptions: seed15Display(),
		options: [
			{ name: 'MP3', value: 'mp3' }, { name: 'Ogg Opus', value: 'ogg_opus' },
			{ name: 'PCM', value: 'pcm' },
			{ name: 'Use Additional JSON or Default (WAV)', value: '' },
			{ name: 'WAV', value: 'wav' },
		],
	},
	{
		displayName: 'Additional Files', name: 'seed15Include', type: 'multiOptions', default: [],
		displayOptions: seed15Display('text', 'reference', 'dubbing', 'native'),
		options: [
			{ name: 'Dubbed or Reference Video', value: 'video_url' },
			{ name: 'Generated Subtitles (JSONL)', value: 'subtitles.jsonl' },
			{ name: 'Generated Subtitles (SRT)', value: 'subtitles.srt' },
			{ name: 'Source Subtitles (JSONL)', value: 'subtitles_source.jsonl' },
			{ name: 'Source Subtitles (SRT)', value: 'subtitles_source.srt' },
		],
		description: 'Video requires a video input. Source subtitles require dubbing.',
	},
	{
		displayName: "Text",
		name: "text",
		type: "string",
		default: "",
		typeOptions: {
			rows: 4
		},
		displayOptions: {
			show: {
				operation: [
					"textToSpeech",
					"textToSpeechV4",
					"textToSpeechV4Turbo",
					"textToDialogue",
					"textToSpeechTurbo",
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite",
					"xaiTts",
					"soundEffect",
					"voiceDesign"
				]
			}
		}
	},
	{
		displayName: "Text Prompt (Seed Audio 1.0)",
		name: "text_prompt",
		type: "string",
		default: "",
		typeOptions: {
			rows: 4
		},
		description: "Prompt text for BytePlus Seed Audio 1.0 (max 3000 chars)",
		displayOptions: {
			show: {
				operation: [
					"seedAudio"
				]
			}
		}
	},
	{
		displayName: "Voice ID",
		name: "voice_id",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"textToSpeech",
					"textToSpeechV4",
					"textToSpeechV4Turbo",
					"textToDialogue",
					"textToSpeechTurbo",
					"xaiTts"
				]
			}
		}
	},
	{
		displayName: "Second Voice ID",
		name: "voice_id_2",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"textToDialogue"
				]
			}
		}
	},
	{
		displayName: "Google TTS Mode",
		name: "google_tts_mode",
		type: "options",
		default: "single",
		displayOptions: {
			show: {
				operation: [
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite"
				]
			}
		},
		options: [
			{
				name: "Single Speaker",
				value: "single"
			},
			{
				name: "Two Speakers",
				value: "multi"
			}
		]
	},
	{
		displayName: "Google Voice Name",
		name: "google_voice_name",
		type: "string",
		default: "Kore",
		displayOptions: {
			show: {
				operation: [
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite"
				]
			}
		}
	},
	{
		displayName: "Speaker 1 Name",
		name: "speaker_1_name",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite"
				]
			}
		}
	},
	{
		displayName: "Speaker 1 Voice",
		name: "speaker_1_voice",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite"
				]
			}
		}
	},
	{
		displayName: "Speaker 2 Name",
		name: "speaker_2_name",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite"
				]
			}
		}
	},
	{
		displayName: "Speaker 2 Voice",
		name: "speaker_2_voice",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite"
				]
			}
		}
	},
	{
		displayName: "Style Prompt",
		name: "style_prompt",
		type: "string",
		default: "",
		typeOptions: {
			rows: 3
		},
		displayOptions: {
			show: {
				operation: [
					"googleTts",
					"googleTts38",
					"googleTts38FlashLite"
				]
			}
		}
	},
	{
		displayName: "Audio URL",
		name: "audio_url",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"transcribe",
					"xaiTranscribe",
					"googleTranscribe",
					"audioIsolation"
				]
			}
		}
	},
	{
		displayName: "Name",
		name: "name",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"voiceClone",
					"dubbing"
				]
			}
		}
	},
	{
		displayName: "Source URL",
		name: "source_url",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"dubbing"
				]
			}
		}
	},
	{
		displayName: "Target Language",
		name: "target_lang",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"dubbing"
				]
			}
		}
	},
	{
		displayName: "Source Language",
		name: "source_lang",
		type: "string",
		default: "",
		displayOptions: {
			show: {
				operation: [
					"dubbing"
				]
			}
		}
	}
],
};
