import type { FrankLabResourceDefinition } from './types';

export const veoLiteResource: FrankLabResourceDefinition = {
	moduleName: 'veoLite',
	displayName: 'VEO LITE',
	statusOperation: 'getStatus',
	operationProperty: {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'createVideo',
		displayOptions: { show: { resource: ['veoLite'] } },
		options: [
			{ name: 'Create Video', value: 'createVideo', action: 'Submit a veo 3.1 lite video task' },
			{ name: 'Get Status', value: 'getStatus', action: 'Get a veo 3.1 lite video task status' },
		],
	},
	fields: [
		{
			displayName: 'Model',
			name: 'model',
			type: 'options',
			noDataExpression: true,
			default: 'veo3.1-lite',
			options: [
				{ name: 'Veo 3.1 Lite', value: 'veo3.1-lite', action: 'Use veo3.1-lite' },
				{ name: 'Veo 3.1 Lite Official', value: 'Veo3.1-lite-official', action: 'Use Veo3.1-lite-official' },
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
			default: 8,
			description: 'Video duration in seconds (8 for veo3.1-lite; 4, 6, or 8 for Veo3.1-lite-official)',
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'Aspect Ratio',
			name: 'aspect_ratio',
			type: 'options',
			noDataExpression: true,
			default: '16:9',
			options: [
				{ name: '16:9', value: '16:9', action: 'Use 16:9 aspect ratio' },
				{ name: '9:16', value: '9:16', action: 'Use 9:16 aspect ratio' },
			],
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'Resolution',
			name: 'resolution',
			type: 'options',
			noDataExpression: true,
			default: '720p',
			options: [
				{ name: '720p', value: '720p', action: 'Render at 720p' },
				{ name: '1080p', value: '1080p', action: 'Render at 1080p' },
			],
			displayOptions: { show: { operation: ['createVideo'] } },
		},
		{
			displayName: 'Reference Image URL',
			name: 'image_url',
			type: 'string',
			default: '',
			description: 'Optional public http(s) frame or reference image URL (for multiple images pass image_urls in Additional JSON)',
			displayOptions: { show: { operation: ['createVideo'] } },
		},
	],
};
