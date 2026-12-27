export class EWUtils {
	static DEFAULT_STORAGE = {
		local: {
			accountInfo: {
				accountName: "",
				accountPhoto: "",
				channelHandle: ""
			},
			username: "",
			token: "",
			clid: "",
			lightApi: {
				endpoint: "",
				enabled: false,
				entitiesToKeys: {},
				autoMusicRoom: "",
				lightShowRoom: ""
			},
			winApi: {
				ws: "ws://127.0.0.1:8765",
				enabled: true
			}
		},
		
		external: {
			cache: {
				mfIdMap: {}
			},
	
			sidebar: {
				paperItemOrder: [],
				idCounter: 0,
				folders: {
					folders:{
						//"CFMORE":{id: "CFMORE", contents: []}
					} // id: {id: `CF${id}`,title: request.title, subtitle: request.subtitle, contents: []}
				},
				separators: {
					separators: {} // id: {id: `CS${id}`,name: request.title}
				}
			},

			customisation: {
				albumLinks: {},
				primaryAlbums: {},
				hiddenSongs: {},
				skippedSongs: {},
				metadata: {},
				extraSongs: {},
				notes: {},
				tags: {
					tags: {}, // id: {id: "", name: "", colour: "", playlist: ""}
					videos: {} // videoId: [tagId]
				} 
			},

			stats: {
				watchtime: {}
			}
		}
	};

	static API_ENDPOINT = "https://music.gtweb.dev/v2/";
	static STORAGE_API = this.API_ENDPOINT + "storage/music/";
	static SIDEBAR_API = this.API_ENDPOINT + "music/sidebar/";
	static EDITOR_API = this.API_ENDPOINT + "music/edit/";
	static USER_API = this.API_ENDPOINT + "music/user/";
	static ARCHIVE_API = this.API_ENDPOINT + "archive/";
	static WT_API = this.API_ENDPOINT + "music/watchtime/";
	static STORAGE_GET = "get";
	static STORAGE_GETPOPULATED = "getpopulated";
	static STORAGE_GETCOMPILED = "compile";
	static STORAGE_GETWITHCACHE = "getwithcache";
	static STORAGE_SET = "set";
	static STORAGE_SETWITHINDEX = "setwithindex";
	static STORAGE_NEW = "new";
	static STORAGE_MOD = "modify";
	static STORAGE_DEL = "del";

	// RECURSIVELY CHECK EACH DIR HAS KEYS IT REQUIRES.
	static CheckHasKeys(cont, shouldHave) {
		const shouldHaveKeys = Object.keys(shouldHave);
		shouldHave = structuredClone(shouldHave);

		// CHECK ALL KEYS, IF DOESN'T EXIST, GIVE DEFAULT VALUE.
		for (let k of shouldHaveKeys) {
			if (cont[k] === undefined || cont[k] === null) {
				cont[k] = shouldHave[k]; // does not have, give default.
				
				continue;
			};

			if (typeof(cont[k]) === "object") { // has children
				cont[k] = this.CheckHasKeys(cont[k], shouldHave[k]); // check children
			};
		};

		return cont;
	};

	static async StorageGetLocal() {
		const storage = await browser.storage.local.get();

		if (Object.keys(storage).length === 0) {
			return this.DEFAULT_STORAGE.local;
		};

		return this.CheckHasKeys(storage, this.DEFAULT_STORAGE.local);
	};

	static async StorageGetExternal({route, localStorage = undefined, body = undefined, extraParams = undefined, respType = undefined}) {
			if (!localStorage) localStorage = await this.StorageGetLocal();

			const username = localStorage.username;
			const token = localStorage.token;

			if (!username || !token) {
				throw Error("No credentials");
			};

			let response;
			let fullRoute = `${route}?user_id=${username}&token=${token}`;
			
			if (extraParams) {
				for (let [k,v] of Object.entries(extraParams)) {
					fullRoute += `&${k}=${v}`;
				};
			};

			if (body) {
				response = await fetch(fullRoute, {method: "POST", body: JSON.stringify(body), headers: {"Content-Type": "application/json"}});
			} else {
				response = await fetch(fullRoute);
			};
			
			if (!response.status.toString().startsWith("2")) {
				fconsole.error(response);
				throw Error(`External response was ${response.status} for ${route}.`);
			};

			return {data: (respType === "plain") ? await response.text() : await response.json(), code: response.status};
	};

	static async StorageSetLocal(toStore) {
		const defaultData = this.DEFAULT_STORAGE.local;
		const storageLocal = {};

		for (const key of Object.keys(defaultData)) {
			const val = toStore[key];
			
			storageLocal[key] = (val) ? val : defaultData[key];
		};

		await browser.storage.local.set(toStore);
	};

	static async StorageSetExternal({route, data, localStorage = undefined, respType = undefined, isFormData = false, extraParams = undefined}) {
		if (!localStorage) {
			localStorage = await this.StorageGetLocal();
		};
		
		const username = localStorage.username;
		const token = localStorage.token;

		if (!username || !token) {
			throw Error("No credentials");
		};

		let fullRoute = `${route}?user_id=${username}&token=${token}`;

		
		if (extraParams) {
			for (let [k,v] of Object.entries(extraParams)) {
				fullRoute += `&${k}=${v}`;
			};
		};

		const request = {
			method: "POST",
			body: (isFormData) ? data :  JSON.stringify(data)
		};

		if (!isFormData) request.headers = {"Content-Type": "application/json"};

		const response = await fetch(fullRoute, request);

		if (!response.status.toString().startsWith("2")) {
			fconsole.error(response);
			throw Error(`External response was ${response.status} for ${route}.`);
		};
		
		return {data: (respType === "plain") ? await response.text() : await response.json(), code: response.status};
	};
};