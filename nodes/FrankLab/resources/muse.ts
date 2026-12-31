import type { FrankLabResourceDefinition } from './types';

export const museResource: FrankLabResourceDefinition = {
	moduleName: 'muse',
	displayName: 'MUSE',
	statusOperation: 'getStatus',
	operationProperty: {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'createVideo',
		displayOptions: { show: { resource: ['muse'] } },
		options: [
			{ name: 'Create Video', value: 'createVideo', action: 'Submit a muse video task' },
			{ name: 'Get Status', value: 'getStatus', action: 'Get a muse video task status' },
		],
	},
	fields: [
		{
			displayName: 'Model',
			name: 'model',
			type: 'options',
			noDataExpression: true,
			default: 'muse-video-2',
			options: [
				{ name: 'Muse Video 2 (720p, 4-30s)', value: 'muse-video-2', action: 'Use Muse Video 2' },
				{ name: 'Muse Video (Legacy, 3-15s)', value: 'muse-video', action: 'Use legacy Muse Video' },
			],
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'Prompt',
			name: 'prompt',
			type: 'string',
			typeOptions: { rows: 4 },
			default: '',
			required: true,
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'Duration',
			name: 'duration',
			type: 'number',
			default: 5,
			description: 'Video duration in seconds (4-30 for Muse Video 2; 3-15 for Muse Video)',
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'Aspect Ratio',
			name: 'aspect_ratio',
			type: 'string',
			default: '16:9',
			description: 'Aspect ratio, for example 16:9, 9:16, 1:1, or 21:9',
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'Reference Image URL',
			name: 'image_url',
			type: 'string',
			default: '',
			description: 'Optional public http(s) reference image URL (for multiple images or multimodal refs pass image_urls / reference_videos / reference_audios in Additional JSON)',
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'NSFW Check',
			name: 'nsfw_check',
			type: 'boolean',
			default: true,
			description: 'Whether to enable upstream safety screening (legacy Muse Video only)',
			displayOptions: { show: { operation: ['createVideo'], model: ['muse-video'] } },
		},
	],
};
