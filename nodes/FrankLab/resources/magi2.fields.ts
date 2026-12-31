import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export const magi2Operations: INodePropertyOptions[] = [
	{
		name: 'Check Video Availability',
		value: 'videoAvailability',
		action: 'Check MAGI-2 video availability',
	},
	{
		name: 'Get Video Status',
		value: 'videoStatus',
		action: 'Get MAGI-2 video task status',
	},
	{
		name: 'Quote Video',
		value: 'videoQuote',
		action: 'Estimate cost of a MAGI-2 video task',
	},
	{
		name: 'Submit Video',
		value: 'videoSubmit',
		action: 'Submit a MAGI-2 video generation task',
	},
];

export const magi2Fields: INodeProperties[] = [
	{
		displayName: 'Model',
		name: 'model',
		type: 'options',
		noDataExpression: true,
		default: 'magi-2',
		description: 'MAGI-2 (540p/720p/1080p) or MAGI-2.5 (1080p, 15k prompt, up to 50 images / 10 videos / 10 audios; input video billed per second)',
		options: [
			{ name: 'MAGI-2', value: 'magi-2' },
			{ name: 'MAGI-2.5', value: 'magi-2.5' },
		],
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'Video Mode',
		name: 'videoMode',
		type: 'options',
		noDataExpression: true,
		default: 'text_to_video',
		options: [
			{
				name: 'First/Last Frame Image to Video',
				value: 'first_frame_image_to_video',
				action: 'Generate video from first frame and optional last frame',
			},
			{
				name: 'Reference to Video (Multimodal)',
				value: 'reference_to_video',
				action: 'Generate video from image, video, and audio references',
			},
			{
				name: 'Text to Video',
				value: 'text_to_video',
				action: 'Generate video from text prompt',
			},
		],
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		typeOptions: {
			rows: 4,
		},
		default: '',
		description: 'Required video description (1-8000 characters), including camera motion, dialogue, and sound cues',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'Duration (Seconds)',
		name: 'duration',
		type: 'number',
		typeOptions: {
			minValue: 4,
			maxValue: 30,
		},
		default: 5,
		description: 'Whole number of output seconds from 4 to 30 (billed per generated second)',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'Resolution',
		name: 'resolution',
		type: 'options',
		noDataExpression: true,
		default: '1080p',
		description: 'Output video resolution: 540p, 720p, or 1080p (first-and-last frame requires 1080p)',
		options: [
			{ name: '1080p (Full HD)', value: '1080p' },
			{ name: '720p (HD)', value: '720p' },
			{ name: '540p (Economy)', value: '540p' },
		],
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'Aspect Ratio',
		name: 'aspect_ratio',
		type: 'options',
		noDataExpression: true,
		default: '16:9',
		description: 'Output aspect ratio (Auto omits aspect_ratio in first-frame mode to follow the first frame)',
		options: [
			{ name: '1:1', value: '1:1' },
			{ name: '16:9', value: '16:9' },
			{ name: '21:9', value: '21:9' },
			{ name: '3:4', value: '3:4' },
			{ name: '4:3', value: '4:3' },
			{ name: '9:16', value: '9:16' },
			{ name: 'Auto (Follow First Frame)', value: 'auto' },
		],
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'Generate Audio',
		name: 'generateAudio',
		type: 'boolean',
		default: true,
		description: 'Whether to generate synchronized native audio (dialogue, sound effects, ambience)',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'Seed',
		name: 'seed',
		type: 'string',
		default: '',
		description: 'Optional integer seed from 0 to 2147483647 (leave empty for random; explicit 0 is preserved)',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
			},
		},
	},
	{
		displayName: 'First Frame URL',
		name: 'firstFrameUrl',
		type: 'string',
		default: '',
		description: 'Required public HTTP(S) image URL (JPG, PNG, or WEBP) used as the first frame',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
				videoMode: ['first_frame_image_to_video'],
			},
		},
	},
	{
		displayName: 'Last Frame URL',
		name: 'lastFrameUrl',
		type: 'string',
		default: '',
		description: 'Optional public HTTP(S) image URL (JPG, PNG, or WEBP) used as the ending frame (1080p only)',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
				videoMode: ['first_frame_image_to_video'],
			},
		},
	},
	{
		displayName: 'Reference Image URLs (1-50)',
		name: 'imageUrls',
		type: 'string',
		typeOptions: {
			rows: 2,
		},
		default: '',
		description: 'Comma- or newline-separated public HTTP(S) image URLs (JPG, PNG, WEBP; up to 10 on MAGI-2, up to 50 on MAGI-2.5)',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
				videoMode: ['reference_to_video'],
			},
		},
	},
	{
		displayName: 'Reference Video URLs (1-10)',
		name: 'videoUrls',
		type: 'string',
		typeOptions: {
			rows: 2,
		},
		default: '',
		description: 'Comma- or newline-separated public HTTP(S) video URLs (MP4, MOV; up to 5 on MAGI-2, up to 10 on MAGI-2.5, total up to 30s; billed per second on MAGI-2.5)',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
				videoMode: ['reference_to_video'],
			},
		},
	},
	{
		displayName: 'Reference Audio URLs (1-10)',
		name: 'audioUrls',
		type: 'string',
		typeOptions: {
			rows: 2,
		},
		default: '',
		description: 'Comma- or newline-separated public HTTP(S) audio URLs (MP3, WAV; up to 5 on MAGI-2, up to 10 on MAGI-2.5, total up to 30s)',
		displayOptions: {
			show: {
				operation: ['videoSubmit', 'videoQuote'],
				videoMode: ['reference_to_video'],
			},
		},
	},
	{
		displayName: 'Idempotency Key',
		name: 'idempotencyKey',
		type: 'string',
		default: '',
		description: 'Optional unique key (auto-generated when empty)',
		displayOptions: {
			show: {
				operation: ['videoSubmit'],
			},
		},
	},
	{
		displayName: 'Accepted Max Franks',
		name: 'acceptedMaxFranks',
		type: 'number',
		default: '',
		description: 'Price cap in Franks (auto-quoted via /quote before submit when empty)',
		displayOptions: {
			show: {
				operation: ['videoSubmit'],
			},
		},
	},
];
