import type { IExecuteFunctions } from 'n8n-workflow';
import type { FrankLabClient } from '../../shared/client';
import { buildPayload } from '../../shared/node-utils';
import { keyFor } from '../../shared/registry';
import { validatePublicMediaUrlsInPayload } from '../../shared/url';
import { alibabaFields, alibabaOperations } from './alibaba.fields';
import type { FrankLabResourceDefinition } from './types';

interface ReferenceImageCollection {
	referenceImage?: Array<{ type: string; url: string }>;
}

interface ReferenceVideoCollection {
	referenceVideo?: Array<{ url: string }>;
}

interface ReferenceAudioCollection {
	referenceAudio?: Array<{ url: string }>;
}

const HAPPYWAN_MAX_REFERENCE_IMAGES = 50;
const HAPPYWAN_MAX_REFERENCE_VIDEOS = 10;
const HAPPYWAN_MAX_REFERENCE_AUDIOS = 10;

function isHappyWanModel(model: string): boolean {
	return model === 'happywan' || model === 'happywan-prime';
}

function parseMediaOrder(raw: unknown): unknown {
	if (Array.isArray(raw)) {
		return raw.length > 0 ? raw : undefined;
	}
	if (typeof raw !== 'string') return undefined;
	const trimmed = raw.trim();
	if (!trimmed) return undefined;
	if (trimmed.startsWith('[')) {
		return JSON.parse(trimmed) as unknown;
	}
	return trimmed;
}

export function buildAlibabaPayload(context: IExecuteFunctions, itemIndex: number, operation: string): Record<string, unknown> {
	const payload = buildPayload(context, itemIndex, 'alibaba', operation);

	if (operation === 'generateImage') {
		const qwenOperation = context.getNodeParameter('qwenOperation', itemIndex, 'text_to_image') as string;
		payload.operation = qwenOperation === 'image_edit' ? 'image_edit' : 'text_to_image';
		if (qwenOperation === 'image_edit') {
			const editImageIds = context.getNodeParameter('editImageIds', itemIndex, []) as string[];
			if (editImageIds.length > 0) payload.editImageIds = editImageIds;
		}
	}

	if (operation === 'generateVideo') {
		const videoModel = context.getNodeParameter('model', itemIndex, '') as string;
		const isWan3 = videoModel === 'wan3.0-video' || videoModel === 'wan3.0-video-prime';
		const isKf2v = videoModel === 'wan2.2-kf2v-flash' || videoModel === 'wan2.1-kf2v-plus';
		const isHappyWan = isHappyWanModel(videoModel);

		if (isWan3) {
			payload.audio = context.getNodeParameter('audio', itemIndex, false) as boolean;
			payload.prompt_extend = context.getNodeParameter('prompt_extend', itemIndex, false) as boolean;
			payload.watermark = context.getNodeParameter('watermark', itemIndex, false) as boolean;
		}

		if (isHappyWan) {
			payload.audio = context.getNodeParameter('audio', itemIndex, false) as boolean;
			payload.watermark = context.getNodeParameter('watermark', itemIndex, false) as boolean;

			const outputFormat = context.getNodeParameter('outputFormat', itemIndex, '') as string;
			if (outputFormat) payload.outputFormat = outputFormat;

			const returnLastFrame = context.getNodeParameter('returnLastFrame', itemIndex, undefined) as boolean | undefined;
			if (typeof returnLastFrame === 'boolean') payload.returnLastFrame = returnLastFrame;

			const durationSeconds = payload.durationSeconds;
			if (durationSeconds !== undefined) {
				const numericDuration = Number(durationSeconds);
				if (
					!Number.isInteger(numericDuration) ||
					(numericDuration !== -1 && (numericDuration < 2 || numericDuration > 45))
				) {
					throw new Error('HappyWan durationSeconds must be -1 or an integer from 2 to 45');
				}
				payload.durationSeconds = numericDuration;
			}

			const referenceImages = context.getNodeParameter('referenceImages', itemIndex, {}) as ReferenceImageCollection;
			const imageItems = (referenceImages.referenceImage ?? []).filter((item) => Boolean(item?.url?.trim()));
			if (imageItems.length > HAPPYWAN_MAX_REFERENCE_IMAGES) {
				throw new Error(`HappyWan supports at most ${HAPPYWAN_MAX_REFERENCE_IMAGES} reference images`);
			}
			if (imageItems.length > 0) {
				payload.referenceImages = imageItems.map((item) => ({
					type: item.type || 'reference_image',
					url: item.url.trim(),
				}));
			}

			const referenceVideos = context.getNodeParameter('referenceVideos', itemIndex, {}) as ReferenceVideoCollection;
			const videoItems = (referenceVideos.referenceVideo ?? []).filter((item) => Boolean(item?.url?.trim()));
			if (videoItems.length > HAPPYWAN_MAX_REFERENCE_VIDEOS) {
				throw new Error(`HappyWan supports at most ${HAPPYWAN_MAX_REFERENCE_VIDEOS} reference videos`);
			}
			if (videoItems.length > 0) {
				payload.referenceVideos = videoItems.map((item) => ({
					type: 'reference_video',
					url: item.url.trim(),
				}));
			}

			const referenceAudios = context.getNodeParameter('referenceAudios', itemIndex, {}) as ReferenceAudioCollection;
			const audioItems = (referenceAudios.referenceAudio ?? []).filter((item) => Boolean(item?.url?.trim()));
			if (audioItems.length > HAPPYWAN_MAX_REFERENCE_AUDIOS) {
				throw new Error(`HappyWan supports at most ${HAPPYWAN_MAX_REFERENCE_AUDIOS} reference audios`);
			}
			if (audioItems.length > 0) {
				payload.referenceAudios = audioItems.map((item) => ({
					type: 'reference_audio',
					url: item.url.trim(),
				}));
			}

			const mediaOrder = parseMediaOrder(context.getNodeParameter('mediaOrder', itemIndex, ''));
			if (mediaOrder !== undefined) payload.mediaOrder = mediaOrder;

			delete payload.prompt_extend;
			delete payload.seed;
			delete payload.negativePrompt;
			delete payload.file;
			delete payload.link;
		}

		if (isWan3 || isKf2v || isHappyWan) {
			const lastFrame = context.getNodeParameter('lastFrame', itemIndex, {}) as Record<string, unknown>;
			if (Object.keys(lastFrame).length > 0) payload.lastFrame = lastFrame;
		}
		if (isWan3 || videoModel === 'happyhorse-1.1-r2v') {
			const referenceImages = context.getNodeParameter('referenceImages', itemIndex, {}) as ReferenceImageCollection;
			if (referenceImages.referenceImage?.length) payload.media = referenceImages.referenceImage;
		}

		const firstFrame = context.getNodeParameter('firstFrame', itemIndex, {}) as Record<string, unknown>;
		if (Object.keys(firstFrame).length > 0) payload.firstFrame = firstFrame;
	}

	validatePublicMediaUrlsInPayload(payload, ['referenceimages', 'referencevideos', 'referenceaudios']);
	return payload;
}

async function executeAlibabaItem(
	context: IExecuteFunctions,
	client: FrankLabClient,
	itemIndex: number,
	operation: string,
): Promise<Record<string, unknown>> {
	const payload = buildAlibabaPayload(context, itemIndex, operation);
	const result = await client.request(keyFor('alibaba', operation), payload);
	const shouldPoll =
		(context.getNodeParameter('waitForCompletion', itemIndex, false) as boolean) &&
		operation !== 'getStatus' &&
		operation !== 'estimate';
	const taskId = typeof result.taskId === 'string' ? result.taskId : '';
	return shouldPoll && taskId ? await client.poll(keyFor('alibaba', 'getStatus'), taskId) : result;
}

export const alibabaResource: FrankLabResourceDefinition = {
	moduleName: 'alibaba',
	displayName: 'Alibaba',
	statusOperation: 'getStatus',
	operationProperty: {
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		default: 'generateVideo',
		displayOptions: { show: { resource: ['alibaba'] } },
		options: alibabaOperations,
	},
	fields: alibabaFields,
	executeItem: executeAlibabaItem,
};
