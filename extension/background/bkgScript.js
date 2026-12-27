import { MWInit } from "../initmw.js";
import { EWUtils } from "../utilsew.js";


const MIDDLEWARE = "../networkMiddleware.js";
const PLAYERPAGE = "../taskFiles/playerPage.js";

const MODULESCRIPTS = {
	"ext": "utilsmw.js",
	"popupService": "popups.js",
	"popupTemplates": "popupTemplates.js",
	"sidebarService": "taskFiles/sidebarService.js",
	"sidebarEditService": "taskFiles/sidebarEditService.js",
	"cacheService": "taskFiles/cacheService.js",
	"middlewareEditors": "taskFiles/middlewareEditors.js",
	"eventDriven": "taskFiles/eventDriven.js",
	"customEndpointService": "taskFiles/customEndpointService.js",
	"baseEditMode": "editModes/_baseEditor.js",
	"albumEditMode": "editModes/albumEditMode.js",
	"playlistEditMode": "editModes/playlistEditMode.js",
	"playerEditMode": "editModes/playerEditMode.js",
	"songEditMode": "editModes/songEditMode.js"
};

const TEMPLATE_ELEMS_FP = "../templateElements.html";

let CLID = undefined;


async function EWInit(injectionTarget) {
	// ?t=... to force refresh of script every time! so can reload ext and not need to reload page when testing.
	const files = Object.entries(MODULESCRIPTS).map(v => [v[0], browser.runtime.getURL(v[1])]);// + "?t=" + Date.now()]);

	const resp1 = await browser.scripting.executeScript({
		"target": injectionTarget,
		"func": MWInit,
		"args": [files],
		"world": "MAIN"
	});

	fconsole.log("EWINIT: INJECT MWINIT RESP1", JSON.stringify(resp1));
};


async function EWInjectMiddleware(injectionTarget) {
	let resp = await browser.scripting.executeScript({
		"target": injectionTarget,
		"files": [MIDDLEWARE],
		"world": "MAIN"
	});

	fconsole.log("EWINJECTMIDDLEWARE RESP", JSON.stringify(resp));

	resp = await browser.scripting.executeScript({
		"target": injectionTarget,
		"files": [PLAYERPAGE],
		"world": "MAIN"
	});

	fconsole.log("EWINJECTPLAYERPAGE RESP", JSON.stringify(resp));
};


async function OnInitTab(request, sender) {
	fconsole.log("BKGSCRIPT STARTED FOR TAB", sender.tab.id);

	const injectionTarget = { "tabId": sender.tab.id };	
	await EWInit(injectionTarget);

	try {await EWInjectMiddleware(injectionTarget);}
	catch (err) {fconsole.error("couldnt inject middleware", err); };
};

async function EWOMGetTemplateElems(request, sender) {
	const file = await fetch(TEMPLATE_ELEMS_FP);
	const text = (await file.text()).replaceAll(/[\t\n]/g, "");

	browser.tabs.sendMessage(sender.tab.id, {
		functionResponseCorrelation: request.functionResponseCorrelation,
		HTMLString: text,
		csAction: "init-template-elems" // CSP REQUIRED SETTING .innerHTML IN ISO WORLD ONLY.
	});
};

async function Big(request, sender) {
	const func = request.storageFunc;
	
	let resp = undefined;
	let api = {};
	let meth = "get";

	if 		(func === "getlocal") resp = await EWUtils.StorageGetLocal();
	else if (func === "getsidebar") {
		api.route = `${EWUtils.SIDEBAR_API}${EWUtils.STORAGE_GETWITHCACHE}`;

	} else if (func === "get-cache") {
		api.route = `${EWUtils.STORAGE_API}cache/${request.id}/${EWUtils.STORAGE_GET}`;
	
	} else if (func === "get-populated") {
		api.route = `${EWUtils.STORAGE_API}cache/${request.id}/${EWUtils.STORAGE_GETPOPULATED}`;

	} else if (func === "mfId-to-id") {
		api.route = `${EWUtils.STORAGE_API}cache/index/mfId/${request.id}/get`; // .STORAGEGET is bulkget. WANT /get
	
	} else if (func === "edit-list") {
		api.route = `${EWUtils.EDITOR_API}listItems/${request.id}`;
	
	} else if (func === "get-library") {
		api.route = `${EWUtils.USER_API}get-library`;
	
	} else if (func === "user-gallery") {
		api.route = `${EWUtils.USER_API}get-gallery`;
		api.extraParams = {"page": (request.params.page) ? request.params.page : 0};

		if (request.params.season) api.extraParams.season = request.params.season;
		if (request.params.dataType) api.extraParams.dataType = request.params.dataType;
		if (request.params.continuationI) api.extraParams.continuationI = request.params.continuationI;
	
	} else if (func === "get-papers") {
		api.route = `${EWUtils.SIDEBAR_API}get-papers-of-ids`;
		api.body = request.data;
	
	} else if (func === "start-archive") {
		api.extraParams = {id_: request.id};

		if (request.files?.length !== 0) {
			api.route = `${EWUtils.ARCHIVE_API}create-with-files`;
			meth = "setWithResp";

			const form = new FormData();

			for (const f of request.files) {
				const blob = new Blob([Uint8Array.from(f.bytes)], { type: f.type });
				form.append("files", blob, f.name);
			};

			request.data = form;
			api.isFormData = true;

		} else {
			api.route = `${EWUtils.ARCHIVE_API}create`;
		};
		
		
	
	} else if (func === "check-archive") {
		api.route = `${EWUtils.ARCHIVE_API}progress`;
		api.extraParams = {tracker_id: request.trackerId};
		api.respType = "plain";

	} else if (func === "archive-usage") {
		api.route = `${EWUtils.ARCHIVE_API}usage`;
	




	} else if (func === "set-cache") {
		api.route = `${EWUtils.STORAGE_API}cache/${EWUtils.STORAGE_SET}`;
		meth = "set";

	} else if (func === "sidebar") {
		let path = `folders/${request.data.data.id}`;

		if (request.data.data.id === "paperItemOrder") {
			path = "paperItemOrder";
			request.data.data = request.data.data.contents;
		};
		
		api.route = `${EWUtils.STORAGE_API}customisation/sidebar/${path}/${EWUtils.STORAGE_SET}`;
		request.data.data._itemsIsContinuation = false;
		request.data.data._itemsHasContinuation = false;
		meth = "set";

	} else if (func === "sidebar-new-folder") {
		api.route = `${EWUtils.STORAGE_API}customisation/sidebar/folders/${EWUtils.STORAGE_NEW}`;
		meth = "setWithResp";
	
	} else if (func === "sidebar-new-sep") {
		api.route = `${EWUtils.STORAGE_API}customisation/sidebar/separators/${EWUtils.STORAGE_NEW}`;
		meth = "setWithResp";

	} else if (func === "sidebar-vis-change") {
		api.route = `${EWUtils.STORAGE_API}customisation/sidebar/hidden/${EWUtils.STORAGE_MOD}`;
		meth = "set";
	
	} else if (func === "sidebar-del") {
		api.route = `${EWUtils.STORAGE_API}customisation/sidebar/${request.data.data.type}s/${request.data.data.id}/${EWUtils.STORAGE_DEL}`;
		meth = "set";
	
	} else if (func === "set-song-hidden" || func === "set-song-skipped") {
		api.route = `${EWUtils.STORAGE_API}customisation/listEdits/${request.data.fromId}/${EWUtils.STORAGE_MOD}`;
		request.data = {
			key: (func === "set-song-hidden") ? "hiddenSongs" : "skippedSongs",
			data: {
				id: request.data.id,
				mode: (request.data.playable) ? "del" : "add"
			}
		};
		meth = "set";
	
	} else if (func === "importance") {
		api.route = `${EWUtils.STORAGE_API}userdata/archive/${EWUtils.STORAGE_SETWITHINDEX}`;
		meth = "set";

	} else if (func === "unlink-season") {
		api.route = `${EWUtils.STORAGE_API}userdata/archive/${request.data.season}/${EWUtils.STORAGE_MOD}`;
		meth = "set";
	
	} else if (func === "edit-metadata") {
		api.route = `${EWUtils.STORAGE_API}customisation/metadata/${EWUtils.STORAGE_SET}`;
		meth = "set";
	
	} else if (func === "list-edit") {
		api.route = `${EWUtils.STORAGE_API}customisation/listEdits/${EWUtils.STORAGE_SET}`;
		meth = "set";

	} else if (func === "add-watchtime") {
		console.error("IGNORING STATS UNTIL 2027 - CHECK MULTIPLE LINES LIKE THIS TO REMOVE.");
		return;
		api.route = `${EWUtils.WT_API}ping`;
		request.data.clid = CLID;
		request.data.tabid = sender.tab.id;
		meth = "set";

	};

	if (Object.keys(api).length === 0 && resp === undefined) throw "FUNC NOT RECOGNISED";

	if (meth === "get") {
		try {
			if (!resp) resp = await EWUtils.StorageGetExternal(api);
		} catch(err) { fconsole.error(err); resp = {}; };

		browser.tabs.sendMessage(sender.tab.id, {
			functionResponseCorrelation: request.functionResponseCorrelation,
			storage: resp.data,
			code: resp.code
		});

	} else if (meth === "set" || meth === "setWithResp") {
		api.data = request.data;

		resp = await EWUtils.StorageSetExternal(api);

		if (meth === "setWithResp") browser.tabs.sendMessage(sender.tab.id, {
			functionResponseCorrelation: request.functionResponseCorrelation,
			storage: resp.data,
			code: resp.code
		});

	};	
};


async function EWOMAutoLights(request) {
	let storage = await EWUtils.StorageGetLocal();

	if (!storage.lightApi.endpoint || (!storage.lightApi.enabled && request.autoMusic)) return;

	let brightness = request.action === "dim" ? 0 :
		request.action === "undim" ? 255 : 
		request.action === "brightness" ? request.value : undefined;

	const room = (request.lightShow) ? storage.lightApi.lightShowRoom : storage.lightApi.autoMusicRoom;

	if (brightness !== undefined) {
		fetch(storage.lightApi.endpoint + "/api/brightness?auto_music=" + request.autoMusic, {
			method: "POST",
			headers: {"Content-Type": "application/json"},
			body: JSON.stringify({
				room,
				brightness,
				transition: request.transition
			})
		}).then(undefined, () => console.error("SETTING BRIGHTNESS FAILED. You need to open the docs of light service once, to allow self-signed certs for this domain."));


	} else if (request.action === "setImg") {
		const blob = new Blob([request.imgData], {type: request.imgType});

		let formData = new FormData();
		formData.append("file", blob);

		fetch(storage.lightApi.endpoint + `/api/set-by-img-file?auto_music=${request.autoMusic}&room=${room}`, {
			method: "POST",
			body: formData
		}).then(v => (request.lightShow) ? void 0 : v.json().then(data => {
			browser.runtime.sendMessage({
				func: "ext-page-colours",
				action: "setCols",
				colours: data.map(v => v.color),
				imgData: request.imgData,
				imgType: request.imgType
			});
		}), () => console.error("SETTING BRIGHTNESS FAILED. You need to open the docs of light service once, to allow self-signed certs for this domain."));
	};
};

function _createWS(storage) {
	console.warn("trying to create ws..");
	ws = new WebSocket(storage.winApi.ws);

	ws.addEventListener("message", async (event) => {
		const data = JSON.parse(event.data);

		if (data.func === "playpause") {
			const storage = (await browser.storage.session.get())?.playpauseFRC;
			if (!storage) return;

			const frc = storage[playingFromTab];

			browser.tabs.sendMessage(playingFromTab, {
				functionResponseCorrelation: frc,
				func: "playpause"
			});
		};
	});

	ws.onerror = () => {
		console.warn("ws error, closing");
		ws.close();
	};
};

async function RichPresence(request, sender) {
	if (playingFromTab !== undefined && sender.tab.id !== playingFromTab && ((!playingFromTabPaused) || request.data.paused)) return;

	playingFromTab = sender.tab.id;
	playingFromTabPaused = request.data.paused;

	let storage = await EWUtils.StorageGetLocal();

	if (!(storage.winApi.ws && storage.winApi.enabled)) return;

	if (ws && ws.readyState === ws.CONNECTING) {
		console.warn("ws connecting...");
		return;
	};

	if ((!ws) || ws.readyState !== ws.OPEN) _createWS(storage);

	ws.send(JSON.stringify(request.data));
	console.log("sent RPC update.");
};

async function DeclarePlayPauseFRC(request, sender) {
	//TAB_PLAYPAUSE_FRC[sender.tab.id] = request.frc;

	const storage = await browser.storage.session.get();
	(storage.playpauseFRC ??= {})[sender.tab.id] = request.frc;

	await browser.storage.session.set(storage);
};

async function RefreshRPCWS() {
	if (ws) {
		console.warn("FORCE CLOSING WS USER INPUT.");
		ws.close();
	};

	let storage = await EWUtils.StorageGetLocal();

	_createWS(storage);
};


function OnMessage(request, sender, sendResponse) {
	if (request.func !== "rpc") fconsole.log("received in EW", JSON.stringify(request), sender, sendResponse);
	
	const f = request.func;
	if (f === "start")                          OnInitTab(request, sender);
	else if (f === "get-template-elements")		EWOMGetTemplateElems(request, sender);
	else if (f === "storage")				    Big(request, sender);
	else if (f === "auto-lights")				EWOMAutoLights(request);
	else if (f === "rpc")						RichPresence(request, sender);
	else if (f === "declare-playpause-frc")		DeclarePlayPauseFRC(request, sender);
	else if (f === "rpc-ws-refresh")			RefreshRPCWS();
	/*else if (f === "save-account-info")         EWOMSaveAccountInfo(request);
	else if (f === "playlist-create")			EWOMOnNewPlaylist(request, sender);
	else if (f === "playlist-delete")			EWOMOnDeletePlaylist(request, sender);
	else if (f === "defineLink")				EWOMDefineLink(request, sender);
	else if (f === "removeLink")				EWOMRemoveLink(request, sender);
	else if (f === "setPrimaryAlbum")			EWOMSetPrimaryAlbum(request, sender);
	else if (f === "setDeletion")				EWOMHideSongFromAlbum(request, sender);
	else if (f === "setSkip")					EWOMHideSongFromAlbum(request, sender);
	else if (f === "edit-metadata")				EWOMEditMetadata(request, sender);
	else if (f === "insert-song")				EWOMInsertSongToAlbum(request);
	else if (f === "remove-inserted-song")		EWOMRemoveInsertedSong(request);
	else if (f === "add-note")					EWOMAddNote(request);
	else if (f === "add-video-to-tag")			EWOMAddVideoToTag(request);
	else if (f === "remove-video-from-tag")		EWOMRemoveVideoFromTag(request);
	else if (f === "create-tag")				EWOMCreateTag(request);*/
};


async function OnCloseTab(tabId, removeInfo) {
	// if window closing, this event fires individually for every tab which is closed.
	// FIRES ON BROWSER CLOSE! AGAIN FOR EVERY TAB WHICH GETS CLOSED.

	console.error("IGNORING STATS UNTIL 2027 - CHECK MULTIPLE LINES LIKE THIS TO REMOVE.");

	const storageLocal = await EWUtils.StorageGetLocal();

	EWUtils.StorageSetExternal({
		route: EWUtils.WT_API + "close",
		data: {
			clid: storageLocal.clid,
			tabid: tabId
		},
	});
}




/* eslint-disable no-restricted-globals */
//@ts-ignore
window.fconsole = class fconsole {
	static kw = "MFIXER:";

	static debug = (...data) => console.debug(this.kw, ...data, "\n  ↳", (new Error().stack.split("\n")[1]));
	static log = (...data) => console.log(this.kw, ...data, "\n  ↳", (new Error().stack.split("\n")[1]));
	static info = (...data) => console.info(this.kw, ...data, "\n  ↳", (new Error().stack.split("\n")[1]));
	static warn = (...data) => console.warn(this.kw, ...data, "\n  ↳", (new Error().stack.split("\n")[1]));
	static error = (...data) => console.error(this.kw, ...data, "\n  ↳", (new Error().stack.split("\n")[1]));
};

let ws = undefined;
let playingFromTab;
let playingFromTabPaused = true;

browser.runtime.onMessage.addListener(OnMessage);
browser.tabs.onRemoved.addListener(OnCloseTab);

// INIT DATA:
EWUtils.StorageGetLocal().then(v => {
	if (v.clid) {
		CLID = v.clid;
		return;
	};

	EWUtils.StorageGetExternal({
		route: EWUtils.USER_API + "clients/new"

	}).then(resp => {
		if (!resp.data?.clid) return;

		v.clid = resp.data.clid;
		EWUtils.StorageSetLocal(v);
		CLID = v.clid;
	});
});