import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const { NodeApiError } = require('n8n-workflow');

const { buildPayload } = await import('../dist/nodes/shared/node-utils.js');
const { FrankLab } = await import('../dist/nodes/FrankLab/FrankLab.node.js');
const { getEndpoint } = await import('../dist/nodes/shared/registry.js');
const { createFrankLabClient } = await import('../dist/nodes/shared/client.js');

function stubContext(params) {
	return {
		getNodeParameter(name, _itemIndex, fallback) {
			if (Object.prototype.hasOwnProperty.call(params, name)) return params[name];
			return fallback;
		},
	};
}

test('VOLNA Seed Audio 1.5 builds native content for all four tasks', () => {
	const build = (params) => buildPayload(stubContext(params), 0, 'volna', 'seedAudio15');
	const prompt = { type: 'text', text: 'the prompt' };
	const video = 'https://media.example/video.mp4';
	const audio = 'https://media.example/audio.wav';
	assert.deepEqual(build({ seed15Prompt: prompt.text }), { content: [prompt] });
	assert.deepEqual(build({ seed15Mode: 'reference', seed15Prompt: prompt.text, seed15AudioRefs: [audio], seed15Video: video }), {
		content: [prompt, { type: 'audio_url', role: 'reference_audio', audio_url: { url: audio } },
			{ type: 'video_url', role: 'reference_video', video_url: { url: video } }],
	});
	assert.deepEqual(build({ seed15Mode: 'separation', seed15Prompt: prompt.text, seed15Separate: audio, seed15Format: 'mp3' }), {
		content: [prompt, { type: 'audio_url', role: 'separate_audio', audio_url: { url: audio } }], output_format: 'mp3',
	});
	assert.deepEqual(build({ seed15Mode: 'dubbing', seed15Video: video, seed15Language: 'ru', seed15Include: ['video_url'],
		payloadJson: JSON.stringify({ dubbing_config: { dialogue_enhancement: 'low' }, watermark: false }) }), {
		content: [{ type: 'video_url', role: 'dubbing_video', video_url: { url: video } }],
		dubbing_config: { target_language: 'ru', dialogue_enhancement: 'low' }, include: ['video_url'], watermark: false,
	});
	const native = { content: [prompt], audio_config: { sample_rate: 44100 }, watermark: false };
	assert.deepEqual(build({ seed15Mode: 'native', payloadJson: JSON.stringify(native) }), native);
	assert.throws(() => build({ seed15Mode: 'reference', seed15Prompt: prompt.text }), /Add an audio/);
	assert.throws(() => build({ seed15Mode: 'dubbing', seed15Video: 'https://localhost/video.mp4' }), /Local media URLs/);
});

test('orkestr getTaskV1 promotes jobId to taskId even when pollKind is set', () => {
	const payload = buildPayload(stubContext({ jobId: 'ork_1', pollKind: 'lyrics' }), 0, 'orkestr', 'getTaskV1');
	assert.equal(payload.taskId, 'ork_1');
	assert.equal(payload.pollKind, 'lyrics');
});

test('minimax taskAction promotes jobId to taskId and keeps the action body only', () => {
	const payload = buildPayload(stubContext({ jobId: 'mm_1', action: 'cancel' }), 0, 'minimax', 'taskAction');
	assert.equal(payload.taskId, 'mm_1');
	assert.equal(payload.action, 'cancel');
});

test('mars imageToVideo sends the DTO-canonical image field, not image_url', () => {
	const payload = buildPayload(stubContext({ image: 'https://cdn.example.com/frame.png', prompt: 'fly' }), 0, 'mars', 'imageToVideo');
	assert.equal(payload.image, 'https://cdn.example.com/frame.png');
	assert.equal(payload.image_url, undefined);
});

test('mars effects carries the required effect_scene, effect and image fields', () => {
	const payload = buildPayload(
		stubContext({
			effect_scene: 'single_character',
			effect: 'fire Aura',
			image: 'https://cdn.example.com/char.png',
		}),
		0,
		'mars',
		'effects',
	);
	assert.equal(payload.effect_scene, 'single_character');
	assert.equal(payload.effect, 'fire Aura');
	assert.equal(payload.image, 'https://cdn.example.com/char.png');
});

test('venus avatarVideo sends image and sound_file, the keys the server normalizes', () => {
	const payload = buildPayload(
		stubContext({ image: 'https://cdn.example.com/face.png', sound_file: 'https://cdn.example.com/voice.mp3' }),
		0,
		'venus',
		'avatarVideo',
	);
	assert.equal(payload.image, 'https://cdn.example.com/face.png');
	assert.equal(payload.sound_file, 'https://cdn.example.com/voice.mp3');
	assert.equal(payload.image_url, undefined);
	assert.equal(payload.sound_file_url, undefined);
});

test('omni videoOmni wraps video_url into the video_list the DTO accepts', () => {
	const payload = buildPayload(stubContext({ video_url: 'https://cdn.example.com/src.mp4', prompt: 'remix' }), 0, 'omni', 'videoOmni');
	assert.deepEqual(payload.video_list, [{ video_url: 'https://cdn.example.com/src.mp4' }]);
	assert.equal(payload.video_url, undefined);
});

test('omni videoOmni leaves an explicit video_list untouched and drops video_url', () => {
	const explicit = [{ video_url: 'https://cdn.example.com/a.mp4' }, { video_url: 'https://cdn.example.com/b.mp4' }];
	const payload = buildPayload(
		stubContext({ video_url: 'https://cdn.example.com/src.mp4', payloadJson: JSON.stringify({ video_list: explicit }) }),
		0,
		'omni',
		'videoOmni',
	);
	assert.deepEqual(payload.video_list, explicit);
	assert.equal(payload.video_url, undefined);
});

test('orkestr v1 music maps operationName into operation for the envelope wrap', () => {
	const payload = buildPayload(stubContext({ operationName: 'extend', prompt: 'intro', style: 'synthwave' }), 0, 'orkestr', 'music');
	assert.equal(payload.operation, 'extend');
	assert.equal(payload.prompt, 'intro');
});

test('falsy values survive payload collection (false booleans and zero numbers)', () => {
	const payload = buildPayload(stubContext({ instrumental: false, seed: 0 }), 0, 'orkestr', 'generate');
	assert.equal(payload.instrumental, false);
	assert.equal(payload.seed, 0);
});

test('media URL validation still rejects local hosts in new-generation fields', () => {
	assert.throws(
		() => buildPayload(stubContext({ image: 'http://127.0.0.1:8080/face.png' }), 0, 'venus', 'avatarVideo'),
		/Local media URLs are not allowed/,
	);
	assert.throws(
		() => buildPayload(stubContext({ image: 'http://169.254.169.254/latest/meta-data' }), 0, 'mars', 'imageToVideo'),
		/Local media URLs are not allowed/,
	);
});

test('bare image keys stay legal for base64-capable surfaces like Jupiter', () => {
	const payload = buildPayload(
		stubContext({ payloadJson: JSON.stringify({ image: 'data:image/png;base64,aGVsbG8=', image_list: [{ image: 'aGVsbG8=' }] }) }),
		0,
		'jupiter',
		'omniImage',
	);
	assert.equal(payload.image, 'data:image/png;base64,aGVsbG8=');
	assert.deepEqual(payload.image_list, [{ image: 'aGVsbG8=' }]);
});

test('omni createVideo maps Google Operation to the operation body field', () => {
	const payload = buildPayload(
		stubContext({ operationMode: 'image_to_video', model: 'veo3', prompt: 'drone shot', duration_seconds: 8 }),
		0,
		'omni',
		'createVideo',
	);
	assert.equal(payload.operation, 'image_to_video');
	assert.equal(payload.model, 'veo3');
	assert.equal(payload.duration_seconds, 8);
});

test('omni google-sub submits carry the prompt and image URL', () => {
	const payload = buildPayload(
		stubContext({ prompt: 'trailer cut', image_url: 'https://cdn.example.com/poster.png' }),
		0,
		'omni',
		'googleSubVideo',
	);
	assert.equal(payload.prompt, 'trailer cut');
	assert.equal(payload.image_url, 'https://cdn.example.com/poster.png');
});

test('kusok createElement maps the portrait image into refer_images', () => {
	const payload = buildPayload(
		stubContext({
			image_url: 'https://cdn.example.com/face.png',
			element_name: 'Host',
			element_description: 'Main presenter',
			reference_type: 'image_refer',
		}),
		0,
		'kusok',
		'createElement',
	);
	assert.deepEqual(payload.refer_images, [{ image_url: 'https://cdn.example.com/face.png' }]);
	assert.equal(payload.image_url, undefined);
	assert.equal(payload.element_name, 'Host');
	assert.equal(payload.element_description, 'Main presenter');
	assert.equal(payload.reference_type, 'image_refer');
});

test('kusok recognize sends the DTO-canonical image field', () => {
	const payload = buildPayload(stubContext({ image: 'https://cdn.example.com/portrait.png' }), 0, 'kusok', 'recognize');
	assert.equal(payload.image, 'https://cdn.example.com/portrait.png');
});

test('kusok getElement passes the element id path parameter', () => {
	const payload = buildPayload(stubContext({ id: 'el_9' }), 0, 'kusok', 'getElement');
	assert.equal(payload.id, 'el_9');
});

test('jupiter recraftImage builds the kie task contract with model and input.image', () => {
	const payload = buildPayload(
		stubContext({ recraftModel: 'recraft/remove-background', image: 'https://cdn.example.com/product.png' }),
		0,
		'jupiter',
		'recraftImage',
	);
	assert.equal(payload.model, 'recraft/remove-background');
	assert.deepEqual(payload.input, { image: 'https://cdn.example.com/product.png' });
	assert.equal(payload.image, undefined);
});


test('hotCoffe createVideo maps operation and model variant fields', () => {
	const payload = buildPayload(
		stubContext({ operationMode: 'text_to_video', modelVariant: 'seedance_2_0', prompt: 'city run', resolution: '1080p' }),
		0,
		'hotCoffe',
		'createVideo',
	);
	assert.equal(payload.operation, 'text_to_video');
	assert.equal(payload.modelVariant, 'seedance_2_0');
	assert.equal(payload.resolution, '1080p');
});

test('neptune textToSpeech carries voice_id, voice_language, voice_speed and migrates legacy voice', () => {
	const direct = buildPayload(
		stubContext({ text: 'Hello there', voice_id: 'genshin_vindi2', voice_language: 'en', voice_speed: 1.1 }),
		0,
		'neptune',
		'textToSpeech',
	);
	assert.equal(direct.text, 'Hello there');
	assert.equal(direct.voice_id, 'genshin_vindi2');
	assert.equal(direct.voice_language, 'en');
	assert.equal(direct.voice_speed, 1.1);

	const migrated = buildPayload(stubContext({ text: 'Hello there', voice: 'genshin_vindi2' }), 0, 'neptune', 'textToSpeech');
	assert.equal(migrated.text, 'Hello there');
	assert.equal(migrated.voice_id, 'genshin_vindi2');
	assert.equal(migrated.voice, undefined);
});

test('mercury identifyFace carries video_url or video_id', () => {
	const byUrl = buildPayload(stubContext({ video_url: 'https://cdn.example.com/face.mp4' }), 0, 'mercury', 'identifyFace');
	assert.equal(byUrl.video_url, 'https://cdn.example.com/face.mp4');
	const byId = buildPayload(stubContext({ video_id: 'vid_123' }), 0, 'mercury', 'identifyFace');
	assert.equal(byId.video_id, 'vid_123');
});

test('pluto textToAudio carries prompt and duration', () => {
	const payload = buildPayload(stubContext({ prompt: 'gentle rain on glass', duration: '5' }), 0, 'pluto', 'textToAudio');
	assert.equal(payload.prompt, 'gentle rain on glass');
	assert.equal(payload.duration, '5');
});

test('pluto videoToAudio carries the video URL', () => {
	const payload = buildPayload(stubContext({ video_url: 'https://cdn.example.com/clip.mp4' }), 0, 'pluto', 'videoToAudio');
	assert.equal(payload.video_url, 'https://cdn.example.com/clip.mp4');
});

test('hotCoffe createVideo wraps video_url into video_list', () => {
	const payload = buildPayload(
		stubContext({ video_url: 'https://cdn.example.com/src.mp4', operationMode: 'video_edit', modelVariant: 'seedance_2_0', prompt: 'recut' }),
		0,
		'hotCoffe',
		'createVideo',
	);
	assert.deepEqual(payload.video_list, [{ video_url: 'https://cdn.example.com/src.mp4' }]);
	assert.equal(payload.video_url, undefined);
	assert.equal(payload.operation, 'video_edit');
});

test('omni quoteBatch wraps flat video fields into request object', () => {
	const payload = buildPayload(
		stubContext({ count: 2, operationMode: 'text_to_video', model: 'omni_1_2', prompt: 'sunset drone' }),
		0,
		'omni',
		'quoteBatch',
	);
	assert.equal(payload.count, 2);
	assert.deepEqual(payload.request, { operation: 'text_to_video', model: 'omni_1_2', prompt: 'sunset drone' });
});

test('dola generate forwards Gemini 4 model_key and thinking_level (including xhigh for Neon/Hydrogen)', () => {
	const neon = buildPayload(
		stubContext({ prompt: 'Design a 3D scene', model_key: 'gemini_4_neon', thinking_level: 'xhigh' }),
		0,
		'dola',
		'generate',
	);
	assert.equal(neon.model_key, 'gemini_4_neon');
	assert.equal(neon.thinking_level, 'xhigh');

	const hydrogen = buildPayload(
		stubContext({ prompt: 'Fast summary', model_key: 'gemini_4_hydrogen', thinking_level: 'high' }),
		0,
		'dola',
		'generate',
	);
	assert.equal(hydrogen.model_key, 'gemini_4_hydrogen');
	assert.equal(hydrogen.thinking_level, 'high');

	const carbon = buildPayload(
		stubContext({ prompt: 'Deep analysis', model_key: 'gemini_4_carbon', thinking_level: 'medium' }),
		0,
		'dola',
		'generate',
	);
	assert.equal(carbon.model_key, 'gemini_4_carbon');
	assert.equal(carbon.thinking_level, 'medium');
});

test('plastinka applySample maps sampleOperation to operation and preserves sampleId', () => {
	const payload = buildPayload(
		stubContext({ videoUrl: 'https://cdn.example.com/v.mp4', sampleOperation: 'replace', sampleId: 'smp_42' }),
		0,
		'plastinka',
		'applySample',
	);
	assert.equal(payload.operation, 'replace');
	assert.equal(payload.sampleId, 'smp_42');
});

test('social publish allows UUID media and rejects localhost media URLs including trimmed and array values', () => {
	const ok = buildPayload(
		stubContext({ platform: 'telegram', media: '11111111-1111-4111-8111-111111111111', caption: 'Hello' }),
		0,
		'social',
		'publish',
	);
	assert.equal(ok.media, '11111111-1111-4111-8111-111111111111');

	assert.throws(
		() => buildPayload(stubContext({ platform: 'telegram', media: 'http://127.0.0.1/secret.mp4', caption: 'No' }), 0, 'social', 'publish'),
		/Local media URLs are not allowed/,
	);

	assert.throws(
		() => buildPayload(stubContext({ platform: 'telegram', media: '  http://127.0.0.1/secret.mp4', caption: 'No' }), 0, 'social', 'publish'),
		/Local media URLs are not allowed/,
	);

	assert.throws(
		() =>
			buildPayload(
				stubContext({
					platform: 'telegram',
					payloadJson: JSON.stringify({ media: ['https://cdn.example.com/ok.mp4', ' http://127.0.0.1/bad.mp4'] }),
				}),
				0,
				'social',
				'publish',
			),
		/Local media URLs are not allowed/,
	);
});

test('flux rejects private/localhost URLs in keyframes with leading whitespace and in startVideo/videoInput UI fields', async () => {
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					payloadJson: JSON.stringify({ request: { keyframes: ['  http://127.0.0.1/frame.png'] } }),
				}),
				0,
				'flux',
				'videoQuote',
			),
		/Local media URLs are not allowed/,
	);

	const frankLabNode = new FrankLab();
	for (const badCase of [
		{ resource: 'flux', operation: 'videoQuote', videoMode: 'v2v', startVideo: 'http://127.0.0.1/clip.mp4', expected: /Local media URLs are not allowed/ },
		{ resource: 'flux', operation: 'videoQuote', videoMode: 'v2v', startVideo: '  http://127.0.0.1/clip.mp4', expected: /Local media URLs are not allowed/ },
		{ resource: 'flux', operation: 'videoQuote', videoMode: 'edit', videoInput: 'http://169.254.169.254/latest/meta-data', expected: /Local media URLs are not allowed/ },
	]) {
		let httpCalled = false;
		const execCtx = {
			getInputData: () => [{ json: {} }],
			getCredentials: async () => ({ apiKey: 'fl_test_key', baseUrl: 'https://apergrex.ru' }),
			getNode: () => ({ name: 'FrankLab' }),
			continueOnFail: () => false,
			getNodeParameter(name, _itemIndex, fallback) {
				if (Object.prototype.hasOwnProperty.call(badCase, name)) return badCase[name];
				return fallback;
			},
			helpers: {
				httpRequest: async () => {
					httpCalled = true;
					return { statusCode: 200, body: {} };
				},
			},
		};
		await assert.rejects(() => frankLabNode.execute.call(execCtx), badCase.expected);
		assert.equal(httpCalled, false);
	}
});

test('unified FrankLab node wraps HTTP errors in NodeApiError with status code, body, and headers', async () => {
	const frankLabNode = new FrankLab();
	const execCtx = {
		getInputData: () => [{ json: {} }],
		getCredentials: async () => ({ apiKey: 'fl_test_key', baseUrl: 'https://apergrex.ru' }),
		getNode: () => ({ name: 'FrankLab', type: '@apergrex/n8n-nodes-franklab.frankLab' }),
		continueOnFail: () => false,
		getNodeParameter(name, _itemIndex, fallback) {
			if (name === 'resource') return 'holst';
			if (name === 'operation') return 'submitImage';
			if (name === 'imageUrl') return 'https://cdn.example.com/pic.png';
			return fallback;
		},
		helpers: {
			httpRequest: async () => ({
				statusCode: 422,
				headers: { 'x-request-id': 'req_422_test' },
				body: { error: 'Unsupported image format' },
			}),
		},
	};

	await assert.rejects(
		() => frankLabNode.execute.call(execCtx),
		(error) => {
			assert.ok(error instanceof NodeApiError, 'HTTP error must be wrapped in NodeApiError');
			assert.equal(error.httpCode, '422');
			assert.match(error.message, /Unsupported image format/);
			return true;
		},
	);
});

test('kusok moonOperation defaults backend to moon and heygenAgent maps pageToken to token', () => {
	const moon = buildPayload(stubContext({ action: 'verify_start' }), 0, 'kusok', 'moonOperation');
	assert.equal(moon.backend, 'moon');
	assert.equal(moon.action, 'verify_start');

	const heygen = buildPayload(stubContext({ providerAccountMode: 'franklab', pageToken: 'cursor_2' }), 0, 'heygenAgent', 'listSessions');
	assert.equal(heygen.token, 'cursor_2');
});

test('mars textToVideo and imageToVideo build canonical Kling 4.0 payloads for mars-v2 and mars-v2-flash', () => {
	const t2v = buildPayload(
		stubContext({
			model: 'mars-v2',
			prompt: 'A golden retriever runs along the beach',
			resolution: '4k',
			dynamic_range: 'hdr',
			duration: 12,
			aspect_ratio: '4:3',
		}),
		0,
		'mars',
		'textToVideo',
	);
	assert.deepEqual(t2v, {
		model_name: 'mars-v2',
		prompt: 'A golden retriever runs along the beach',
		settings: { resolution: '4k', dynamic_range: 'hdr', duration: 12, aspect_ratio: '4:3' },
	});

	const i2v = buildPayload(
		stubContext({
			model: 'mars-v2',
			prompt: 'Smooth transition through @Image2',
			image: 'https://cdn.example.com/start.png',
			middle_frame_urls: 'https://cdn.example.com/mid1.png, https://cdn.example.com/mid2.png',
			image_tail: 'https://cdn.example.com/end.png',
			resolution: '1080p',
			dynamic_range: 'hdr',
			duration: 15,
			aspect_ratio: '16:9',
		}),
		0,
		'mars',
		'imageToVideo',
	);
	assert.deepEqual(i2v, {
		model_name: 'mars-v2',
		settings: { resolution: '1080p', dynamic_range: 'hdr', duration: 15 },
		contents: [
			{ type: 'prompt', text: 'Smooth transition through @Image2' },
			{ type: 'first_frame', url: 'https://cdn.example.com/start.png' },
			{ type: 'middle_frame', url: 'https://cdn.example.com/mid1.png', id: 'Image2' },
			{ type: 'middle_frame', url: 'https://cdn.example.com/mid2.png', id: 'Image3' },
			{ type: 'last_frame', url: 'https://cdn.example.com/end.png' },
		],
	});

	// Custom contents via payloadJson must strip flat image/prompt/image_tail, and Flash must clamp to 720p without dynamic_range
	const customContents = buildPayload(
		stubContext({
			model: 'mars-v2-flash',
			prompt: 'stale flat prompt',
			image: 'https://cdn.example.com/stale.png',
			resolution: '4k',
			dynamic_range: 'hdr',
			payloadJson: JSON.stringify({
				contents: [
					{ type: 'prompt', text: 'Custom flash prompt' },
					{ type: 'first_frame', url: 'https://cdn.example.com/real.png' },
				],
				settings: { resolution: '4k', dynamic_range: 'hdr', aspect_ratio: '16:9', duration: 6 },
			}),
		}),
		0,
		'mars',
		'imageToVideo',
	);
	assert.deepEqual(customContents, {
		model_name: 'mars-v2-flash',
		settings: { resolution: '720p', duration: 6 },
		contents: [
			{ type: 'prompt', text: 'Custom flash prompt' },
			{ type: 'first_frame', url: 'https://cdn.example.com/real.png' },
		],
	});

	const flashI2v = buildPayload(
		stubContext({
			model: 'mars-v2-flash',
			prompt: 'Camera pushes in',
			image: 'https://cdn.example.com/start.png',
			middle_frame_urls: 'https://cdn.example.com/ignored.png',
			image_tail: 'https://cdn.example.com/ignored-end.png',
			duration: 8,
		}),
		0,
		'mars',
		'imageToVideo',
	);
	assert.deepEqual(flashI2v, {
		model_name: 'mars-v2-flash',
		settings: { resolution: '720p', duration: 8 },
		contents: [
			{ type: 'prompt', text: 'Camera pushes in' },
			{ type: 'first_frame', url: 'https://cdn.example.com/start.png' },
		],
	});
});

test('saturn video builds canonical Kling 4.0 Omni payload with base_video, feature_video, keyframes, elements, voices, audio and 4K HDR', () => {
	const omni = buildPayload(
		stubContext({
			model_name: 'saturn-v2',
			prompt: '@Element1 speaks with @Voice1 while editing @Video1',
			resolution: '4k',
			dynamic_range: 'hdr',
			duration: 10,
			aspect_ratio: 'adaptive',
			audio: 'native',
			first_frame_url: 'https://cdn.example.com/first.png',
			middle_frame_urls: 'https://cdn.example.com/mid.png',
			refer_image_urls: 'https://cdn.example.com/ref.png',
			last_frame_url: 'https://cdn.example.com/last.png',
			base_video_url: 'https://cdn.example.com/base.mp4',
			feature_video_url: 'https://cdn.example.com/ref.mp4',
			element_ids: 'el_1, el_2',
			voice_ids: 'v_1',
		}),
		0,
		'saturn',
		'video',
	);
	assert.deepEqual(omni, {
		model_name: 'saturn-v2',
		settings: { resolution: '4k', dynamic_range: 'hdr', duration: 10, aspect_ratio: 'adaptive', audio: 'native' },
		contents: [
			{ type: 'prompt', text: '@Element1 speaks with @Voice1 while editing @Video1' },
			{ type: 'first_frame', url: 'https://cdn.example.com/first.png', id: 'Image1' },
			{ type: 'middle_frame', url: 'https://cdn.example.com/mid.png', id: 'Image2' },
			{ type: 'refer_image', url: 'https://cdn.example.com/ref.png', id: 'Image3' },
			{ type: 'last_frame', url: 'https://cdn.example.com/last.png', id: 'Image4' },
			{ type: 'base_video', url: 'https://cdn.example.com/base.mp4', id: 'Video1' },
			{ type: 'feature_video', url: 'https://cdn.example.com/ref.mp4', id: 'Video2' },
			{ type: 'element', element_id: 'el_1', id: 'Element1' },
			{ type: 'element', element_id: 'el_2', id: 'Element2' },
			{ type: 'voice', voice_id: 'v_1', id: 'Voice1' },
		],
	});

	assert.throws(
		() => buildPayload(stubContext({ model_name: 'saturn-v2', base_video_url: 'http://127.0.0.1/private.mp4' }), 0, 'saturn', 'video'),
		/Local media URLs are not allowed/,
	);
});

test('jupiter midjourneyImage maps 16-action fields, skips empty image_urls[], and enforces SSRF on image_urls and mask_url', () => {
	const imagine = buildPayload(
		stubContext({
			operationMode: 'imagine',
			prompt: 'stormy lighthouse',
			image_urls: [],
			mjVersion: 'v8.2',
			mjSize: '16:9',
			mjQuality: 1,
			speed: 'fast',
			style: 'raw',
			stylize: 250,
			chaos: 0,
			weird: 0,
			seed: 42,
			negative_prompt: 'blurry',
		}),
		0,
		'jupiter',
		'midjourneyImage',
	);
	assert.equal(imagine.operation, 'imagine');
	assert.equal(imagine.version, 'v8.2');
	assert.equal(imagine.size, '16:9');
	assert.equal(imagine.quality, 1);
	assert.equal(imagine.chaos, 0);
	assert.equal(imagine.weird, 0);
	assert.equal(imagine.seed, 42);
	assert.equal(imagine.image_urls, undefined);

	const modal = buildPayload(
		stubContext({
			operationMode: 'modal',
			parent_task_id: 'franklab_parent_1',
			mask_url: 'https://cdn.example.com/mask.png',
			prompt: 'bright sky',
		}),
		0,
		'jupiter',
		'midjourneyImage',
	);
	assert.equal(modal.operation, 'modal');
	assert.equal(modal.parent_task_id, 'franklab_parent_1');
	assert.equal(modal.mask_url, 'https://cdn.example.com/mask.png');

	const props = new FrankLab().description.properties;
	const mjActionProp = props.find(
		(p) =>
			p.name === 'operationMode' &&
			p.displayOptions?.show?.resource?.[0] === 'jupiter' &&
			p.displayOptions?.show?.operation?.includes('midjourneyImage'),
	);
	assert.deepEqual(
		mjActionProp.options.map((o) => o.value),
		[
			'blend',
			'describe',
			'edits',
			'high-variation',
			'imagine',
			'inpaint',
			'low-variation',
			'modal',
			'pan',
			'remix-strong',
			'remix-subtle',
			'reroll',
			'upscale',
			'variation',
			'zoom',
		],
	);

	assert.throws(
		() =>
			buildPayload(
				stubContext({
					operationMode: 'blend',
					image_urls: ['https://cdn.example.com/ok.jpg', 'http://169.254.169.254/latest/meta-data'],
				}),
				0,
				'jupiter',
				'midjourneyImage',
			),
		/Local media URLs are not allowed/,
	);
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					operationMode: 'modal',
					parent_task_id: 'franklab_parent_1',
					mask_url: 'http://127.0.0.1:8080/mask.png',
				}),
				0,
				'jupiter',
				'midjourneyImage',
			),
		/Local media URLs are not allowed/,
	);
});

test('economy_rail execution_mode scopes strictly to covered /v1 operations, strips direct, and rejects hotCoffe video_extend', () => {
	const ok = buildPayload(
		stubContext({
			operationMode: 'text_to_video',
			modelVariant: 'seedance_2_0',
			prompt: 'ocean waves',
			execution_mode: 'economy_rail',
		}),
		0,
		'hotCoffe',
		'createVideo',
	);
	assert.equal(ok.execution_mode, 'economy_rail');

	const explicitDirect = buildPayload(
		stubContext({
			prompt: 'portrait study',
			model_name: 'mist',
			execution_mode: 'direct',
			seed: null,
		}),
		0,
		'jupiter',
		'omniImage',
	);
	assert.equal(explicitDirect.execution_mode, undefined);
	assert.equal(explicitDirect.model_name, 'mist');
	assert.equal('seed' in explicitDirect, false);

	assert.throws(
		() =>
			buildPayload(
				stubContext({
					prompt: 'portrait study',
					payloadJson: JSON.stringify({ reference_images: ['http://127.0.0.1/private.png'] }),
				}),
				0,
				'jupiter',
				'gptImageCodex',
			),
		/Local media URLs are not allowed/,
	);

	assert.throws(
		() =>
			buildPayload(
				stubContext({
					operationMode: 'video_extend',
					modelVariant: 'seedance_2_0',
					prompt: 'extend clip',
					execution_mode: 'economy_rail',
				}),
				0,
				'hotCoffe',
				'createVideo',
			),
		/video_extend is not supported on economy_rail/,
	);

	const props = new FrankLab().description.properties;
	const execProps = props.filter((p) => p.name === 'execution_mode');
	for (const execProp of execProps) {
		const res = execProp.displayOptions?.show?.resource?.[0];
		if (['hotCoffe', 'moon'].includes(res)) {
			assert.deepEqual(
				execProp.options.map((o) => o.value),
				['', 'economy_rail', 'economy_rail_ext'],
			);
		} else if (['jupiter', 'mars', 'saturn', 'alibaba', 'minimax', 'omni'].includes(res)) {
			assert.deepEqual(
				execProp.options.map((o) => o.value),
				['', 'economy_rail'],
			);
		} else if (res === 'x') {
			assert.deepEqual(
				execProp.options.map((o) => o.value),
				['', 'economy_rail', 'supergrok', 'xai_api'],
			);
		}
	}
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					operationMode: 'video_extend',
					modelVariant: 'seedance_2_0',
					prompt: 'extend clip',
					execution_mode: 'economy_rail_ext',
				}),
				0,
				'hotCoffe',
				'createVideo',
			),
		/video_extend is not supported on economy_rail/,
	);
	const omniModelName = props.find(
		(p) => p.name === 'model_name' && p.displayOptions?.show?.resource?.[0] === 'jupiter',
	);
	assert.deepEqual(omniModelName.displayOptions.show.operation, ['omniImage']);
	const byResource = Object.fromEntries(execProps.map((p) => [p.displayOptions.show.resource[0], p.displayOptions.show.operation]));
	assert.deepEqual(byResource.jupiter, ['omniImage', 'seedreamImage', 'geminiImage']);
	assert.deepEqual(byResource.mars, ['textToVideo', 'imageToVideo']);
	assert.deepEqual(byResource.saturn, ['video', 'turboTextToVideo', 'turboImageToVideo']);
	assert.deepEqual(byResource.hotCoffe, ['createVideo']);
	assert.deepEqual(byResource.alibaba, ['generateVideo']);
	assert.deepEqual(byResource.minimax, ['createVideo']);
	assert.deepEqual(byResource.moon, ['createVideo']);
	assert.deepEqual(byResource.omni, ['createVideo']);
	assert.deepEqual(byResource.x, ['imagineVideo']);
});



test('jupiter omniImage builds canonical Kling 4.0 Image Standard and Long payloads and rejects private URLs', () => {
	const std = buildPayload(
		stubContext({
			model_name: 'jupiter-v2',
			prompt: 'Editorial portrait @Element1 with @Image1',
			kling4_result_type: 'series',
			series_amount: 'auto',
			resolution: '8k',
			aspect_ratio: '3:4',
			reference_images: 'https://cdn.example.com/ref1.png',
			element_ids: 'el_img_1',
			n: 5,
		}),
		0,
		'jupiter',
		'omniImage',
	);
	assert.equal(std.model_name, 'jupiter-v2');
	assert.equal(std.prompt, undefined);
	assert.equal(std.n, undefined);
	assert.deepEqual(std.settings, {
		result_type: 'series',
		series_amount: 'auto',
		resolution: '8k',
		aspect_ratio: '3:4',
	});
	assert.deepEqual(std.contents, [
		{ type: 'prompt', text: 'Editorial portrait @Element1 with @Image1' },
		{ type: 'refer_image', url: 'https://cdn.example.com/ref1.png', id: 'Image1' },
		{ type: 'element', element_id: 'el_img_1', id: 'Element1' },
	]);

	const ecom = buildPayload(
		stubContext({
			model_name: 'jupiter-v2-long',
			prompt: 'Product detail page for @Image1',
			kling4_long_skill: 'ecommerce',
			kling4_long_length: 'long',
			resolution: '2k',
			reference_images: 'https://cdn.example.com/prod1.png, https://cdn.example.com/prod2.png',
		}),
		0,
		'jupiter',
		'omniImage',
	);
	assert.equal(ecom.model_name, 'jupiter-v2-long');
	assert.deepEqual(ecom.settings, { skill: 'ecommerce', length: 'long', resolution: '2k' });
	assert.deepEqual(ecom.contents, [
		{ type: 'prompt', text: 'Product detail page for @Image1' },
		{ type: 'refer_image', url: 'https://cdn.example.com/prod1.png', id: 'Image1' },
		{ type: 'refer_image', url: 'https://cdn.example.com/prod2.png', id: 'Image2' },
	]);

	const webpage = buildPayload(
		stubContext({
			model_name: 'jupiter-v2-long',
			prompt: 'SaaS landing page',
			kling4_long_skill: 'webpage',
			kling4_long_length: 'long',
			resolution: '1k',
			style_refer_image_url: 'https://cdn.example.com/style.png',
			subject_refer_image_url: 'https://cdn.example.com/subj.png',
		}),
		0,
		'jupiter',
		'omniImage',
	);
	assert.deepEqual(webpage.settings, { skill: 'webpage', resolution: '1k' });
	assert.deepEqual(webpage.contents, [
		{ type: 'prompt', text: 'SaaS landing page' },
		{ type: 'style_refer_image', url: 'https://cdn.example.com/style.png', id: 'Image1' },
		{ type: 'subject_refer_image', url: 'https://cdn.example.com/subj.png', id: 'Image2' },
	]);

	// Rejects private SSRF URLs and non-HTTPS URLs
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					model_name: 'jupiter-v2',
					prompt: 'Bad SSRF',
					reference_images: 'http://127.0.0.1/secret.png',
				}),
				0,
				'jupiter',
				'omniImage',
			),
		/Local media URLs are not allowed/,
	);
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					model_name: 'jupiter-v2',
					prompt: 'HTTP rejected',
					reference_images: 'http://cdn.example.com/insecure.png',
				}),
				0,
				'jupiter',
				'omniImage',
			),
		/https:\/\//i,
	);

	// Enforces combined <= 10 limit, ecommerce 1..3 limit, and valid series_amount
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					model_name: 'jupiter-v2',
					prompt: 'Too many refs+elements',
					reference_images: Array.from({ length: 6 }, (_, i) => `https://cdn.example.com/${i}.png`).join(','),
					element_ids: 'e1,e2,e3,e4,e5',
				}),
				0,
				'jupiter',
				'omniImage',
			),
		/10/,
	);
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					model_name: 'jupiter-v2-long',
					prompt: 'Missing ecommerce refs',
					kling4_long_skill: 'ecommerce',
				}),
				0,
				'jupiter',
				'omniImage',
			),
		/1 to 3/,
	);
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					model_name: 'jupiter-v2',
					prompt: 'Invalid series amount',
					kling4_result_type: 'series',
					series_amount: 'abc',
				}),
				0,
				'jupiter',
				'omniImage',
			),
		/series_amount/,
	);

	// Preserves legacy jupiter-v1-5 / payloadJson model_name and scrubs kling4_* helpers
	const legacy = buildPayload(
		stubContext({
			model_name: 'jupiter-v1-5',
			payloadJson: JSON.stringify({ model_name: 'mist', prompt: 'Legacy mist' }),
			kling4_result_type: 'series',
			kling4_long_skill: 'webpage',
		}),
		0,
		'jupiter',
		'omniImage',
	);
	assert.equal(legacy.model_name, 'mist');
	assert.equal(legacy.kling4_result_type, undefined);
	assert.equal(legacy.kling4_long_skill, undefined);
});

test('Extended Jupiter image maps mediaExtModel to model and rejects local image_urls arrays', () => {
	const payload = buildPayload(
		stubContext({ mediaExtModel: 'vidu-image', prompt: 'sunset cliff', resolution: '2K' }),
		0,
		'jupiter',
		'viduImage',
	);
	assert.equal(payload.model, 'vidu-image');
	assert.equal(payload.prompt, 'sunset cliff');
	assert.throws(
		() =>
			buildPayload(
				stubContext({
					prompt: 'bad ref',
					payloadJson: JSON.stringify({ image_urls: ['http://169.254.169.254/latest/meta-data'] }),
				}),
				0,
				'vidu',
				'createVideo',
			),
		/Local media URLs are not allowed/,
	);
});

test('magi2 builds canonical payloads for all 3 modes, preserves seed 0, auto-quotes, and blocks SSRF URLs', async () => {
	const { FrankLab } = await import('../dist/nodes/FrankLab/FrankLab.node.js');
	const node = new FrankLab();
	const calls = [];
	const mockResponse = (method, url, body) => {
		calls.push({ method, url, body });
		if (url.endsWith('/franklab/jobs/magi2/videos/quote')) {
			return { success: true, data: { mode: body.request.video_generation_mode, cost_unit: 'per_second', estimated_cost_franks: 104.92 } };
		}
		return { success: true, data: { taskId: '11111111-1111-4111-8111-111111111111', status: 'reserved' } };
	};
	const makeContext = (params) => ({
		getInputData: () => [{ json: {} }],
		getCredentials: async () => ({ baseUrl: 'https://apergrex.ru', apiKey: 'flk_test' }),
		getNode: () => ({ name: 'FrankLab' }),
		continueOnFail: () => false,
		getNodeParameter: (name, _index, fallback) => (name in params ? params[name] : fallback),
		helpers: {
			httpRequest: async (opts) => ({
				statusCode: opts.url.endsWith('/franklab/jobs/magi2/videos') ? 202 : 200,
				headers: {},
				body: mockResponse(opts.method, opts.url, opts.body),
			}),
		},
	});

	await node.execute.call(
		makeContext({
			resource: 'magi2',
			operation: 'videoSubmit',
			videoMode: 'text_to_video',
			prompt: 'A quiet lake at sunrise',
			duration: 5,
			aspect_ratio: '21:9',
			generateAudio: true,
			seed: '0',
			waitForCompletion: false,
		}),
	);
	assert.equal(calls.length, 2);
	assert.equal(calls[0].url, 'https://apergrex.ru/franklab/api/franklab/jobs/magi2/videos/quote');
	assert.equal(calls[1].body.acceptedMaxFranks, 104.92);
	assert.equal(calls[1].body.request.seed, 0);
	assert.equal(calls[1].body.request.aspect_ratio, '21:9');

	calls.length = 0;
	await node.execute.call(
		makeContext({
			resource: 'magi2',
			operation: 'videoQuote',
			videoMode: 'first_frame_image_to_video',
			prompt: 'Camera pushes in smoothly',
			duration: 6,
			aspect_ratio: 'auto',
			generateAudio: false,
			firstFrameUrl: 'https://cdn.example.com/first.jpg',
			lastFrameUrl: 'https://cdn.example.com/last.jpg',
		}),
	);
	assert.equal(calls[0].body.request.aspect_ratio, undefined);
	assert.deepEqual(calls[0].body.request.image_urls, ['https://cdn.example.com/first.jpg']);
	assert.equal(calls[0].body.request.last_frame_url, 'https://cdn.example.com/last.jpg');
	assert.equal(calls[0].body.request.generate_audio, false);

	calls.length = 0;
	await node.execute.call(
		makeContext({
			resource: 'magi2',
			operation: 'videoQuote',
			videoMode: 'reference_to_video',
			prompt: 'Combine subject and ambience',
			duration: 10,
			aspect_ratio: '16:9',
			imageUrls: 'https://cdn.example.com/a.jpg, https://cdn.example.com/b.png',
			videoUrls: 'https://cdn.example.com/motion.mp4',
			audioUrls: 'https://cdn.example.com/ambience.wav',
		}),
	);
	assert.deepEqual(calls[0].body.request.image_urls, ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/b.png']);
	assert.deepEqual(calls[0].body.request.video_urls, ['https://cdn.example.com/motion.mp4']);
	assert.deepEqual(calls[0].body.request.audio_urls, ['https://cdn.example.com/ambience.wav']);

	await assert.rejects(
		() =>
			node.execute.call(
				makeContext({
					resource: 'magi2',
					operation: 'videoQuote',
					videoMode: 'first_frame_image_to_video',
					prompt: 'Blocked loopback',
					firstFrameUrl: 'http://127.0.0.1/private.jpg',
				}),
			),
		/Local media URLs are not allowed/,
	);

	calls.length = 0;
	await node.execute.call(
		makeContext({
			resource: 'magi2',
			operation: 'videoQuote',
			videoMode: 'text_to_video',
			resolution: '540p',
			prompt: 'Fast economy preview',
			duration: 5,
		}),
	);
	assert.equal(calls[0].body.request.resolution, '540p');

	await assert.rejects(
		() =>
			node.execute.call(
				makeContext({
					resource: 'magi2',
					operation: 'videoQuote',
					videoMode: 'first_frame_image_to_video',
					resolution: '720p',
					prompt: 'Last frame requires 1080p',
					firstFrameUrl: 'https://cdn.example.com/first.jpg',
					lastFrameUrl: 'https://cdn.example.com/last.jpg',
				}),
			),
		/1080p/,
	);

	calls.length = 0;
	await node.execute.call(
		makeContext({
			resource: 'magi2',
			operation: 'videoQuote',
			model: 'magi-2.5',
			videoMode: 'text_to_video',
			resolution: '1080p',
			prompt: 'MAGI-2.5 1080p test',
			duration: 5,
		}),
	);
	assert.equal(calls[0].body.request.model, 'magi-2.5');

	await assert.rejects(
		() =>
			node.execute.call(
				makeContext({
					resource: 'magi2',
					operation: 'videoQuote',
					model: 'magi-2.5',
					videoMode: 'text_to_video',
					resolution: '720p',
					prompt: 'MAGI-2.5 rejects 720p',
				}),
			),
		/1080p/,
	);

	await assert.rejects(
		() =>
			node.execute.call(
				makeContext({
					resource: 'magi2',
					operation: 'videoQuote',
					model: 'magi-2.5',
					videoMode: 'first_frame_image_to_video',
					resolution: '1080p',
					aspect_ratio: '21:9',
					prompt: 'MAGI-2.5 rejects 21:9 in first-frame mode',
					firstFrameUrl: 'https://cdn.example.com/first.jpg',
				}),
			),
		/21:9/,
	);
});

test('alibaba HappyWan and HappyWan Prime build canonical payloads across T2V, last_frame, first_last_frame, R2V, video_edit, and video_extend', async () => {
	const { buildAlibabaPayload } = await import('../dist/nodes/FrankLab/resources/alibaba.js');

	// 1. T2V with smart auto duration (-1), mov output, returnLastFrame, and explicit omission of seed/prompt_extend/negativePrompt/file/link
	const t2v = buildAlibabaPayload(
		stubContext({
			model: 'happywan',
			operationMode: 'text_to_video',
			prompt: 'A red fox trots through a snowy pine forest',
			resolution: '1080P',
			durationSeconds: -1,
			ratio: '16:9',
			audio: true,
			watermark: false,
			outputFormat: 'mov',
			returnLastFrame: true,
			seed: 12345,
			prompt_extend: true,
			payloadJson: JSON.stringify({
				seed: 999,
				prompt_extend: true,
				negativePrompt: 'blurry',
				file: { storedFileId: 'f1', url: 'https://franklab.ru/franklab/api/media/f1' },
				link: 'https://example.com/page',
			}),
		}),
		0,
		'generateVideo',
	);
	assert.deepEqual(t2v, {
		model: 'happywan',
		operation: 'text_to_video',
		prompt: 'A red fox trots through a snowy pine forest',
		resolution: '1080P',
		durationSeconds: -1,
		ratio: '16:9',
		audio: true,
		watermark: false,
		outputFormat: 'mov',
		returnLastFrame: true,
	});
	assert.equal('seed' in t2v, false);
	assert.equal('prompt_extend' in t2v, false);
	assert.equal('negativePrompt' in t2v, false);
	assert.equal('file' in t2v, false);
	assert.equal('link' in t2v, false);

	// 2. Standalone last_frame with optional prompt omitted on happywan-prime
	const lastFrameOnly = buildAlibabaPayload(
		stubContext({
			model: 'happywan-prime',
			operationMode: 'last_frame',
			prompt: '',
			resolution: '720P',
			durationSeconds: 10,
			ratio: 'adaptive',
			audio: false,
			watermark: false,
			outputFormat: 'mp4',
			returnLastFrame: false,
			lastFrame: {
				storedFileId: '11111111-1111-4111-8111-111111111111',
				url: 'https://franklab.ru/franklab/api/media/11111111-1111-4111-8111-111111111111',
				mimeType: 'image/png',
				width: 1280,
				height: 720,
				sizeBytes: 102400,
			},
		}),
		0,
		'generateVideo',
	);
	assert.equal(lastFrameOnly.model, 'happywan-prime');
	assert.equal(lastFrameOnly.operation, 'last_frame');
	assert.equal(lastFrameOnly.prompt, undefined);
	assert.equal(lastFrameOnly.firstFrame, undefined);
	assert.equal(lastFrameOnly.lastFrame.storedFileId, '11111111-1111-4111-8111-111111111111');
	assert.equal(lastFrameOnly.returnLastFrame, false);

	// 3. first_last_frame with both firstFrame and lastFrame and 45s max duration
	const firstLast = buildAlibabaPayload(
		stubContext({
			model: 'happywan',
			operationMode: 'first_last_frame',
			resolution: '480P',
			durationSeconds: 45,
			ratio: '9:16',
			audio: true,
			watermark: false,
			outputFormat: 'mp4',
			returnLastFrame: true,
			firstFrame: {
				storedFileId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
				url: 'https://franklab.ru/franklab/api/media/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
			},
			lastFrame: {
				storedFileId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
				url: 'https://franklab.ru/franklab/api/media/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
			},
		}),
		0,
		'generateVideo',
	);
	assert.equal(firstLast.operation, 'first_last_frame');
	assert.equal(firstLast.durationSeconds, 45);
	assert.equal(firstLast.firstFrame.storedFileId, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
	assert.equal(firstLast.lastFrame.storedFileId, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

	// 4. Multimodal reference_to_video with referenceImages, referenceVideos, referenceAudios, and mediaOrder
	const r2v = buildAlibabaPayload(
		stubContext({
			model: 'happywan-prime',
			operationMode: 'reference_to_video',
			prompt: 'Subject walks through the neon street with matching voiceover',
			resolution: '1080P',
			durationSeconds: 12,
			ratio: '21:9',
			audio: true,
			watermark: false,
			outputFormat: 'mp4',
			returnLastFrame: true,
			referenceImages: {
				referenceImage: [
					{ type: 'reference_image', url: 'https://franklab.ru/franklab/api/media/img-1' },
					{ type: 'reference_image', url: 'https://franklab.ru/franklab/api/media/img-2' },
				],
			},
			referenceVideos: {
				referenceVideo: [{ url: 'https://franklab.ru/franklab/api/media/vid-1' }],
			},
			referenceAudios: {
				referenceAudio: [{ url: 'https://franklab.ru/franklab/api/media/aud-1' }],
			},
			mediaOrder: JSON.stringify(['image:0', 'video:0', 'audio:0', 'image:1']),
		}),
		0,
		'generateVideo',
	);
	assert.equal(r2v.model, 'happywan-prime');
	assert.equal(r2v.operation, 'reference_to_video');
	assert.equal(r2v.media, undefined);
	assert.deepEqual(r2v.referenceImages, [
		{ type: 'reference_image', url: 'https://franklab.ru/franklab/api/media/img-1' },
		{ type: 'reference_image', url: 'https://franklab.ru/franklab/api/media/img-2' },
	]);
	assert.deepEqual(r2v.referenceVideos, [
		{ type: 'reference_video', url: 'https://franklab.ru/franklab/api/media/vid-1' },
	]);
	assert.deepEqual(r2v.referenceAudios, [
		{ type: 'reference_audio', url: 'https://franklab.ru/franklab/api/media/aud-1' },
	]);
	assert.deepEqual(r2v.mediaOrder, ['image:0', 'video:0', 'audio:0', 'image:1']);

	// 5. video_edit and video_extend
	const videoEdit = buildAlibabaPayload(
		stubContext({
			model: 'happywan',
			operationMode: 'video_edit',
			prompt: 'Replace the background with a sunlit coastal highway',
			resolution: '720P',
			durationSeconds: 8,
			outputFormat: 'mov',
			returnLastFrame: true,
			referenceVideos: {
				referenceVideo: [{ url: 'https://franklab.ru/franklab/api/media/edit-src' }],
			},
		}),
		0,
		'generateVideo',
	);
	assert.equal(videoEdit.operation, 'video_edit');
	assert.equal(videoEdit.outputFormat, 'mov');
	assert.equal(videoEdit.returnLastFrame, true);
	assert.deepEqual(videoEdit.referenceVideos, [
		{ type: 'reference_video', url: 'https://franklab.ru/franklab/api/media/edit-src' },
	]);

	const videoExtend = buildAlibabaPayload(
		stubContext({
			model: 'happywan-prime',
			operationMode: 'video_extend',
			resolution: '1080P',
			durationSeconds: 15,
			referenceVideos: {
				referenceVideo: [{ url: 'https://franklab.ru/franklab/api/media/extend-src' }],
			},
		}),
		0,
		'generateVideo',
	);
	assert.equal(videoExtend.operation, 'video_extend');
	assert.equal(videoExtend.prompt, undefined);
	assert.deepEqual(videoExtend.referenceVideos, [
		{ type: 'reference_video', url: 'https://franklab.ru/franklab/api/media/extend-src' },
	]);

	// 6. SSRF and limit guards
	assert.throws(
		() =>
			buildAlibabaPayload(
				stubContext({
					model: 'happywan',
					operationMode: 'reference_to_video',
					resolution: '720P',
					durationSeconds: 5,
					referenceVideos: {
						referenceVideo: [{ url: 'http://127.0.0.1/private.mp4' }],
					},
				}),
				0,
				'generateVideo',
			),
		/Local media URLs are not allowed/,
	);
	assert.throws(
		() =>
			buildAlibabaPayload(
				stubContext({
					model: 'happywan',
					operationMode: 'reference_to_video',
					resolution: '720P',
					durationSeconds: 5,
					referenceAudios: {
						referenceAudio: [{ url: 'http://169.254.169.254/latest/meta-data' }],
					},
				}),
				0,
				'generateVideo',
			),
		/Local media URLs are not allowed/,
	);
	assert.throws(
		() =>
			buildAlibabaPayload(
				stubContext({
					model: 'happywan',
					operationMode: 'text_to_video',
					prompt: 'Too long',
					resolution: '720P',
					durationSeconds: 46,
				}),
				0,
				'generateVideo',
			),
		/durationSeconds/,
	);

	// 7. UI property schema assertions for Alibaba HappyWan
	const props = new FrankLab().description.properties;
	const alibabaProps = props.filter((p) => p.displayOptions?.show?.resource?.[0] === 'alibaba');
	const promptProp = alibabaProps.find((p) => p.name === 'prompt');
	assert.notEqual(promptProp.required, true);

	const videoModelProp = alibabaProps.find(
		(p) => p.name === 'model' && p.displayOptions?.show?.operation?.includes('generateVideo'),
	);
	const modelValues = videoModelProp.options.map((o) => o.value);
	assert.ok(modelValues.includes('happywan'));
	assert.ok(modelValues.includes('happywan-prime'));

	const opModeProp = alibabaProps.find((p) => p.name === 'operationMode');
	const opModeValues = opModeProp.options.map((o) => o.value);
	assert.ok(opModeValues.includes('last_frame'));
	assert.ok(opModeValues.includes('first_last_frame'));

	const seedProp = alibabaProps.find((p) => p.name === 'seed');
	assert.deepEqual(seedProp.displayOptions?.hide?.model, ['happywan', 'happywan-prime']);

	const promptExtendProp = alibabaProps.find((p) => p.name === 'prompt_extend');
	assert.equal(promptExtendProp.displayOptions?.show?.model?.includes('happywan'), false);
	assert.equal(promptExtendProp.displayOptions?.show?.model?.includes('happywan-prime'), false);
});

test('jupiter geminiImage supports gemini-nano-banana-3 with 8K and scoped background', () => {
	const transparentPayload = buildPayload(
		stubContext({
			model_id: 'gemini-nano-banana-3',
			prompt: 'Glass sticker icon on transparent canvas',
			image_size: '8K',
			background: 'transparent',
		}),
		0,
		'jupiter',
		'geminiImage',
	);
	assert.equal(transparentPayload.model_id, 'gemini-nano-banana-3');
	assert.equal(transparentPayload.image_size, '8K');
	assert.equal(transparentPayload.background, 'transparent');

	const autoBackgroundPayload = buildPayload(
		stubContext({
			model_id: 'gemini-nano-banana-3',
			prompt: 'Editorial portrait',
			image_size: '2K',
			background: 'auto',
		}),
		0,
		'jupiter',
		'geminiImage',
	);
	assert.equal(autoBackgroundPayload.model_id, 'gemini-nano-banana-3');
	assert.equal(autoBackgroundPayload.background, undefined);

	const props = new FrankLab().description.properties;
	const jupiterProps = props.filter((p) => p.displayOptions?.show?.resource?.[0] === 'jupiter');
	const modelProp = jupiterProps.find(
		(p) => p.name === 'model_id' && p.displayOptions?.show?.operation?.includes('geminiImage'),
	);
	assert.ok(modelProp.options.some((o) => o.value === 'gemini-nano-banana-3'));

	const sizeProp = jupiterProps.find(
		(p) => p.name === 'image_size' && p.displayOptions?.show?.operation?.includes('geminiImage'),
	);
	assert.ok(sizeProp.options.some((o) => o.value === '8K'));

	const backgroundProp = jupiterProps.find(
		(p) => p.name === 'background' && p.displayOptions?.show?.operation?.includes('geminiImage'),
	);
	assert.deepEqual(backgroundProp.displayOptions?.show?.model_id, ['gemini-nano-banana-3']);
	assert.deepEqual(
		backgroundProp.options.map((o) => o.value),
		['auto', 'opaque', 'transparent'],
	);

	const economyPayload = buildPayload(
		stubContext({
			model_id: 'gemini-nano-banana-3',
			execution_mode: 'economy_rail',
			prompt: 'Transparent 8K mascot',
			image_size: '8K',
			background: 'transparent',
		}),
		0,
		'jupiter',
		'geminiImage',
	);
	assert.equal(economyPayload.model_id, 'gemini-nano-banana-3');
	assert.equal(economyPayload.execution_mode, 'economy_rail');
	assert.equal(economyPayload.image_size, '8K');
	assert.equal(economyPayload.background, 'transparent');
});

test('volna seedTts3 builds canonical Seed TTS 3.0 payloads and omits pcm bit_rate', () => {
	const mp3Payload = buildPayload(
		stubContext({
			text: '[happy] Welcome to Seed TTS 3.0',
			voice: 'multi_female_tuanzi_v3_uranus_bigtts',
			response_format: 'mp3',
			sample_rate: '24000',
			bit_rate: '160000',
			speed: 1.2,
			volume: 1.1,
			pitch: -2,
			instructions: 'Warm narrator',
			language_code: 'en',
			enable_subtitle: true,
			silence_duration: 500,
		}),
		0,
		'volna',
		'seedTts3',
	);
	assert.equal(mp3Payload.text, '[happy] Welcome to Seed TTS 3.0');
	assert.equal(mp3Payload.voice, 'multi_female_tuanzi_v3_uranus_bigtts');
	assert.equal(mp3Payload.response_format, 'mp3');
	assert.equal(mp3Payload.sample_rate, 24000);
	assert.equal(mp3Payload.bit_rate, 160000);
	assert.equal(mp3Payload.speed, 1.2);
	assert.equal(mp3Payload.volume, 1.1);
	assert.equal(mp3Payload.pitch, -2);
	assert.equal(mp3Payload.instructions, 'Warm narrator');
	assert.equal(mp3Payload.language_code, 'en');
	assert.equal(mp3Payload.enable_subtitle, true);
	assert.equal(mp3Payload.silence_duration, 500);

	const pcmPayload = buildPayload(
		stubContext({
			ssml: '<speak>Raw PCM test</speak>',
			voice: 'multi_male_alex_v3_uranus_bigtts',
			voice_custom: 'custom_v3_voice',
			response_format: 'pcm',
			sample_rate: '48000',
			bit_rate: '64000',
			pitch: 0,
			silence_duration: 0,
		}),
		0,
		'volna',
		'seedTts3',
	);
	assert.equal(pcmPayload.ssml, '<speak>Raw PCM test</speak>');
	assert.equal(pcmPayload.voice_custom, 'custom_v3_voice');
	assert.equal(pcmPayload.response_format, 'pcm');
	assert.equal(pcmPayload.sample_rate, 48000);
	assert.equal(pcmPayload.bit_rate, undefined);
	assert.equal(pcmPayload.pitch, undefined);
	assert.equal(pcmPayload.silence_duration, undefined);
});

test('real n8n getNodeParameter strict fallback (throws when fallback is undefined) succeeds for buildPayload and Alibaba HappyWan', async () => {
	function strictN8nContext(params) {
		return {
			getNodeParameter(name, _itemIndex, fallback) {
				if (Object.prototype.hasOwnProperty.call(params, name)) return params[name];
				if (fallback === undefined) {
					throw new Error(`Could not get parameter "${name}"`);
				}
				return fallback;
			},
		};
	}

	assert.deepEqual(buildPayload(strictN8nContext({}), 0, 'volna', 'listSeedTts3VoicesRpc'), {});
	const ttsPayload = buildPayload(
		strictN8nContext({ text: 'Strict n8n test', voice: 'multi_male_alex_v3_uranus_bigtts' }),
		0,
		'volna',
		'seedTts3',
	);
	assert.equal(ttsPayload.text, 'Strict n8n test');
	assert.equal(ttsPayload.voice, 'multi_male_alex_v3_uranus_bigtts');

	const nb3Payload = buildPayload(
		strictN8nContext({ model_id: 'gemini-nano-banana-3', prompt: 'Cube', image_size: '1K', execution_mode: 'economy_rail' }),
		0,
		'jupiter',
		'geminiImage',
	);
	assert.equal(nb3Payload.model_id, 'gemini-nano-banana-3');
	assert.equal(nb3Payload.execution_mode, 'economy_rail');

	const { buildAlibabaPayload } = await import('../dist/nodes/FrankLab/resources/alibaba.js');
	const happyWanPayload = buildAlibabaPayload(
		strictN8nContext({ model: 'happywan', prompt: 'Strict HappyWan test' }),
		0,
		'generateVideo',
	);
	assert.equal(happyWanPayload.model, 'happywan');
	assert.equal(happyWanPayload.returnLastFrame, undefined);
});

test('social publish forwards articleTitle and articleCategories for hybrid rails and allows text-only Slack without media', () => {
	const ghostPayload = buildPayload(
		stubContext({
			platform: 'ghost',
			caption: '# Release Notes\n\nBody text.',
			articleTitle: 'Release Notes',
			articleCategories: 'engineering, releases',
		}),
		0,
		'social',
		'publish',
	);
	assert.equal(ghostPayload.platform, 'ghost');
	assert.equal(ghostPayload.articleTitle, 'Release Notes');
	assert.equal(ghostPayload.articleCategories, 'engineering, releases');
	assert.equal(ghostPayload.media, undefined);

	const slackPayload = buildPayload(
		stubContext({
			platform: 'slack',
			caption: 'Deployment complete',
		}),
		0,
		'social',
		'publish',
	);
	assert.equal(slackPayload.platform, 'slack');
	assert.equal(slackPayload.caption, 'Deployment complete');
	assert.equal(slackPayload.media, undefined);
});

test('social resource supports X (Twitter) as the 23rd platform', () => {
	const twitterPayload = buildPayload(
		stubContext({
			platform: 'twitter',
			caption: 'Shipping v0.11.0',
		}),
		0,
		'social',
		'publish',
	);
	assert.equal(twitterPayload.platform, 'twitter');
	assert.equal(twitterPayload.caption, 'Shipping v0.11.0');
});

test('muse resource routes via /make/muse/videos, defaults to muse-video for v1 compatibility, and omits nsfw_check on muse-video-2', async () => {
	const createEp = getEndpoint('muse.createVideo');
	const statusEp = getEndpoint('muse.getStatus');
	assert.equal(createEp.path, '/make/muse/videos');
	assert.equal(createEp.defaultModel, 'muse-video');
	assert.equal(statusEp.path, '/make/muse/videos/:taskId');

	const captured = [];
	const client = createFrankLabClient({
		apiKey: 'fl_test_key',
		baseUrl: 'https://apergrex.ru/franklab/api',
		fetch: async (url, init) => {
			captured.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
			return {
				ok: true,
				status: 202,
				headers: new Headers({ 'content-type': 'application/json' }),
				json: async () => ({ success: true, data: { taskId: 'FL-MUSE-2', status: 'queued' } }),
				text: async () => JSON.stringify({ success: true, data: { taskId: 'FL-MUSE-2', status: 'queued' } }),
			};
		},
	});

	await client.request('muse.createVideo', {
		model: 'muse-video-2',
		prompt: 'Waves at sunset',
		duration: 8,
		aspect_ratio: '16:9',
		nsfw_check: true,
	});
	await client.request('muse.createVideo', {
		model: 'muse-video',
		prompt: 'Legacy waves',
		duration: 5,
		aspect_ratio: '16:9',
		nsfw_check: false,
	});

	assert.equal(captured[0].url, 'https://apergrex.ru/franklab/api/make/muse/videos');
	assert.equal(captured[0].body.model, 'muse-video-2');
	assert.equal(captured[0].body.request.nsfw_check, undefined);
	assert.equal(captured[1].body.model, 'muse-video');
	assert.equal(captured[1].body.request.nsfw_check, false);
});




