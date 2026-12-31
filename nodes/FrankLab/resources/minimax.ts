import type { FrankLabResourceDefinition } from './types';

export const minimaxResource: FrankLabResourceDefinition = {
	moduleName: 'minimax',
	displayName: 'MiniMax',
	statusOperation: {
		default: 'getTask',
		h3Highspeed: 'getH3HighspeedStatus',
	},
	operationProperty: {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'createVideo',
		displayOptions: { show: { resource: ['minimax'] } },
		options: [
	{
		name: "Create Video",
		value: "createVideo",
		action: "Submit a mini max h3 video task"
	},
	{
		name: "Create Video (H3 Highspeed)",
		value: "h3Highspeed",
		action: "Submit a minimax h3 highspeed video task"
	},
	{
		name: "Get H3 Highspeed Status",
		value: "getH3HighspeedStatus",
		action: "Get a minimax h3 highspeed task status"
	},
	{
		name: "Get Task",
		value: "getTask",
		action: "Get a mini max task"
	},
	{
		name: "Idempotency Key",
		value: "idempotencyKey",
		action: "Mint an idempotency key"
	},
	{
		name: "List Videos",
		value: "listVideos",
		action: "List mini max video tasks"
	},
	{
		name: "Task Action",
		value: "taskAction",
		action: "Cancel or delete a mini max task"
	}
		],
	},
	fields: [
	{
		displayName: "Execution Mode",
		name: "execution_mode",
		type: "options",
		default: "",
		description: "Optional execution route (Economy Pool is a draft-tier route without automatic fallback)",
		options: [
			{
				name: "Direct (Default)",
				value: ""
			},
			{
				name: "Economy Pool (Draft)",
				value: "economy_rail"
			}
		],
		displayOptions: {
			show: {
				operation: [
					"createVideo"
				]
			}
		}
	},
	{
		displayName: "Prompt",
		name: "prompt",
		type: "string",
		typeOptions: {
			rows: 4
		},
		default: "",
		required: true,
		displayOptions: {
			show: {
				operation: [
					"createVideo",
					"h3Highspeed"
				]
			}
		}
	},
	{
		displayName: "Scenario",
		name: "scenario",
		type: "options",
		noDataExpression: true,
		default: "text_to_video",
		options: [
			{
				name: "First and Last Frame to Video",
				value: "first_last_frame_to_video",
				action: "Use first and last frames"
			},
			{
				name: "First Frame to Video",
				value: "first_frame_to_video",
				action: "Use a first frame"
			},
			{
				name: "Last Frame to Video",
				value: "last_frame_to_video",
				action: "Use a last frame"
			},
			{
				name: "Reference to Video",
				value: "reference_to_video",
				action: "Use reference media"
			},
			{
				name: "Text to Video",
				value: "text_to_video",
				action: "Generate from text"
			}
		],
		required: true,
		displayOptions: {
			show: {
				operation: [
					"createVideo"
				]
			}
		}
	},
	{
		displayName: "Resolution",
		name: "resolution",
		type: "options",
		noDataExpression: true,
		default: "768P",
		options: [
			{
				name: "768P",
				value: "768P",
				action: "Render at 768P"
			},
			{
				name: "2K",
				value: "2K",
				action: "Render at 2K"
			}
		],
		displayOptions: {
			show: {
				operation: [
					"createVideo"
				]
			}
		}
	},
	{
		displayName: "Highspeed Resolution",
		name: "resolution",
		type: "options",
		noDataExpression: true,
		default: "768P",
		options: [
			{ name: "480P", value: "480P", action: "Render at 480P" },
			{ name: "768P", value: "768P", action: "Render at 768P" }
		],
		displayOptions: { show: { operation: ["h3Highspeed"] } }
	},
	{
		displayName: "Duration",
		name: "duration",
		type: "number",
		default: "",
		required: true,
		description: "Video duration in seconds (4-15)",
		displayOptions: {
			show: {
				operation: [
					"createVideo",
					"h3Highspeed"
				]
			}
		}
	},
	{
		displayName: "Aspect Ratio",
		name: "aspect_ratio",
		type: "string",
		default: "",
		description: "Optional aspect ratio for H3 Highspeed, for example 16:9",
		displayOptions: { show: { operation: ["h3Highspeed"] } }
	},
	{
		displayName: "Reference Image URL",
		name: "image_url",
		type: "string",
		default: "",
		description: "Optional public http(s) image URL for H3 Highspeed (pass image_urls, videos, or sounds in Additional JSON for multi-ref)",
		displayOptions: { show: { operation: ["h3Highspeed"] } }
	},
	{
		displayName: "Ratio",
		name: "ratio",
		type: "string",
		default: "",
		description: "Concrete aspect ratio for text_to_video (for example 16:9) or adaptive for frame-based scenarios",
		displayOptions: {
			show: {
				operation: [
					"createVideo"
				]
			}
		}
	},
	{
		displayName: "Idempotency Key",
		name: "idempotency_key",
		type: "string",
		default: "",
		required: true,
		description: "Idempotency key (mint one with the Idempotency Key operation)",
		displayOptions: {
			show: {
				operation: [
					"createVideo"
				]
			}
		}
	},
	{
		displayName: "First Frame Stored File ID",
		name: "first_frame_stored_file_id",
		type: "string",
		default: "",
		description: "Optional partner-scoped stored file ID for the first frame",
		displayOptions: {
			show: {
				operation: [
					"createVideo"
				]
			}
		}
	},
	{
		displayName: "Action",
		name: "action",
		type: "options",
		noDataExpression: true,
		default: "cancel",
		options: [
			{
				name: "Cancel",
				value: "cancel",
				action: "Cancel the task"
			},
			{
				name: "Delete",
				value: "delete",
				action: "Delete the task"
			}
		],
		required: true,
		displayOptions: {
			show: {
				operation: [
					"taskAction"
				]
			}
		}
	},
	{
		displayName: "Page Number",
		name: "page_num",
		type: "number",
		default: "",
		description: "Optional results page for List Videos",
		displayOptions: {
			show: {
				operation: [
					"listVideos"
				]
			}
		}
	},
	{
		displayName: "Page Size",
		name: "page_size",
		type: "number",
		default: "",
		description: "Optional page size for List Videos",
		displayOptions: {
			show: {
				operation: [
					"listVideos"
				]
			}
		}
	}
],
};
