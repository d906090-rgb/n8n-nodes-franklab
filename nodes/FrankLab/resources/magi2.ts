import type { IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type { FrankLabClient } from '../../shared/client';
import { buildPayload, validateModulePayload } from '../../shared/node-utils';
import { keyFor } from '../../shared/registry';
import { magi2Fields, magi2Operations } from './magi2.fields';
import type { FrankLabResourceDefinition } from './types';

function generateIdempotencyKey(): string {
	const rand = Math.random().toString(36).slice(2, 12);
	return `n8n-magi2-${Date.now()}-${rand}`;
}

function splitUrlList(raw: string): string[] {
	return raw
		.split(/[\r\n,]+/)
		.map((entry) => entry.trim())
		.filter((entry) => entry.length > 0);
}

function buildClosedMagi2Body(
	operation: string,
	raw: Record<string, unknown>,
	model: string,
	videoMode: string,
	resolution: string,
	generateAudio: boolean,
	seedRaw: string,
	firstFrameUrl: string,
	lastFrameUrl: string,
	imageUrlsRaw: string,
	videoUrlsRaw: string,
	audioUrlsRaw: string,
): Record<string, unknown> {
	const existingRequest =
		typeof raw.request === 'object' && raw.request !== null && !Array.isArray(raw.request)
			? { ...(raw.request as Record<string, unknown>) }
			: undefined;

	const request: Record<string, unknown> = existingRequest ?? {};
	const resolvedModel = typeof request.model === 'string' && request.model.trim()
		? request.model.trim()
		: (model || 'magi-2');
	request.model = resolvedModel;
	const mode = typeof request.video_generation_mode === 'string' && request.video_generation_mode
		? request.video_generation_mode
		: videoMode;
	request.video_generation_mode = mode;
	const resolvedResolution = typeof request.resolution === 'string' && request.resolution.trim()
		? request.resolution.trim()
		: (resolution || '1080p');
	request.resolution = resolvedResolution;

	if (raw.prompt && !request.prompt) request.prompt = raw.prompt;
	if (raw.duration !== undefined && raw.duration !== '' && request.duration === undefined) {
		const parsed = Number(raw.duration);
		if (Number.isFinite(parsed)) request.duration = parsed;
	}
	if (request.duration === undefined) request.duration = 5;

	const rawAspect = typeof raw.aspect_ratio === 'string' ? raw.aspect_ratio.trim() : '';
	if (!request.aspect_ratio) {
		if (rawAspect && rawAspect !== 'auto') {
			request.aspect_ratio = rawAspect;
		} else if (mode !== 'first_frame_image_to_video') {
			request.aspect_ratio = '16:9';
		}
	} else if (request.aspect_ratio === 'auto') {
		delete request.aspect_ratio;
	}

	if (request.generate_audio === undefined) {
		request.generate_audio = generateAudio;
	}

	const trimmedSeed = seedRaw.trim();
	if (request.seed === undefined && trimmedSeed !== '') {
		const parsedSeed = Number(trimmedSeed);
		if (Number.isInteger(parsedSeed) && parsedSeed >= 0) {
			request.seed = parsedSeed;
		}
	}

	if (mode === 'first_frame_image_to_video') {
		const first = firstFrameUrl.trim();
		if (!request.image_urls && first) request.image_urls = [first];
		const last = lastFrameUrl.trim();
		if (!request.last_frame_url && last) request.last_frame_url = last;
	} else if (mode === 'reference_to_video') {
		const images = splitUrlList(imageUrlsRaw);
		const videos = splitUrlList(videoUrlsRaw);
		const audios = splitUrlList(audioUrlsRaw);
		if (!request.image_urls && images.length > 0) request.image_urls = images;
		if (!request.video_urls && videos.length > 0) request.video_urls = videos;
		if (!request.audio_urls && audios.length > 0) request.audio_urls = audios;
	}

	if (operation === 'videoQuote') {
		return { request };
	}
	return {
		request,
		idempotencyKey:
			typeof raw.idempotencyKey === 'string' && raw.idempotencyKey.trim()
				? raw.idempotencyKey.trim()
				: generateIdempotencyKey(),
		...(raw.acceptedMaxFranks !== undefined && raw.acceptedMaxFranks !== ''
			? { acceptedMaxFranks: Number(raw.acceptedMaxFranks) }
			: {}),
	};
}

async function executeMagi2Item(
	context: IExecuteFunctions,
	client: FrankLabClient,
	itemIndex: number,
	operation: string,
): Promise<Record<string, unknown>> {
	const raw = buildPayload(context, itemIndex, 'magi2', operation);
	let payload = raw;

	if (operation === 'videoQuote' || operation === 'videoSubmit') {
		const model = context.getNodeParameter('model', itemIndex, 'magi-2') as string;
		const videoMode = context.getNodeParameter('videoMode', itemIndex, 'text_to_video') as string;
		const resolution = context.getNodeParameter('resolution', itemIndex, '1080p') as string;
		const generateAudio = context.getNodeParameter('generateAudio', itemIndex, true) as boolean;
		const seedRaw = context.getNodeParameter('seed', itemIndex, '') as string;
		const firstFrameUrl = context.getNodeParameter('firstFrameUrl', itemIndex, '') as string;
		const lastFrameUrl = context.getNodeParameter('lastFrameUrl', itemIndex, '') as string;
		const imageUrlsRaw = context.getNodeParameter('imageUrls', itemIndex, '') as string;
		const videoUrlsRaw = context.getNodeParameter('videoUrls', itemIndex, '') as string;
		const audioUrlsRaw = context.getNodeParameter('audioUrls', itemIndex, '') as string;

		payload = buildClosedMagi2Body(
			operation,
			raw,
			model,
			videoMode,
			resolution,
			generateAudio,
			seedRaw,
			firstFrameUrl,
			lastFrameUrl,
			imageUrlsRaw,
			videoUrlsRaw,
			audioUrlsRaw,
		);
		const reqObj = payload.request as Record<string, unknown> | undefined;
		if (reqObj && reqObj.model === 'magi-2.5' && reqObj.resolution !== '1080p') {
			throw new NodeOperationError(
				context.getNode(),
				'MAGI-2.5 supports 1080p resolution only',
				{ itemIndex },
			);
		}
		if (
			reqObj
			&& reqObj.model === 'magi-2.5'
			&& reqObj.video_generation_mode === 'first_frame_image_to_video'
			&& reqObj.aspect_ratio === '21:9'
		) {
			throw new NodeOperationError(
				context.getNode(),
				'MAGI-2.5 does not support 21:9 aspect ratio in first_frame_image_to_video mode',
				{ itemIndex },
			);
		}
		if (
			reqObj
			&& reqObj.video_generation_mode === 'first_frame_image_to_video'
			&& reqObj.last_frame_url
			&& reqObj.resolution !== '1080p'
		) {
			throw new NodeOperationError(
				context.getNode(),
				'MAGI-2 first-and-last frame (last_frame_url) requires resolution 1080p',
				{ itemIndex },
			);
		}
		validateModulePayload('magi2', payload);

		if (operation === 'videoSubmit' && payload.acceptedMaxFranks === undefined) {
			const quoteRes = await client.request(keyFor('magi2', 'videoQuote'), { request: payload.request });
			const quotedCost = Number(quoteRes.estimated_cost_franks ?? quoteRes.max_cost_franks ?? 0);
			if (!(quotedCost > 0)) {
				throw new NodeOperationError(context.getNode(), 'Could not resolve acceptedMaxFranks from MAGI-2 quote', {
					itemIndex,
				});
			}
			payload.acceptedMaxFranks = quotedCost;
		}
	}

	const result = await client.request(keyFor('magi2', operation), payload);
	const shouldPoll =
		(context.getNodeParameter('waitForCompletion', itemIndex, false) as boolean) && operation === 'videoSubmit';
	const taskId = typeof result.taskId === 'string' ? result.taskId : '';
	return shouldPoll && taskId ? await client.poll(keyFor('magi2', 'videoStatus'), taskId) : result;
}

export const magi2Resource: FrankLabResourceDefinition = {
	moduleName: 'magi2',
	displayName: 'MAGI-2',
	statusOperation: { videoSubmit: 'videoStatus' },
	operationProperty: {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'videoSubmit',
		displayOptions: { show: { resource: ['magi2'] } },
		options: magi2Operations,
	},
	fields: magi2Fields,
	executeItem: executeMagi2Item,
};
