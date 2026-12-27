export class PlaylistEditMode extends baseEditMode {

	affectsBrowsePage = true;

	ImportancePrimary(state, pageId) {
		const OnSubmit = (popup) => {
			const year = Number(popup.querySelector("#year input").value);
			const season = popup.querySelector("#season input").value;

			const title = popup.querySelector("#r-title input").value;
			const useTitle = popup.querySelector("#use-title input").checked;

			let id = undefined;
			if (useTitle) id = "CR_" + title;
			else id = `${year}-${season}`;

			ext.DispatchFunctionToEW({
				func: "storage",
				storageFunc: "importance",
				data: {
					data: {
						id: id,
						year: isNaN(year) ? 0 : year,
						season,
						dates: popup.querySelector("#dates input").value,
						description: popup.querySelector("#description input").value,
						primary: pageId,
						related: [pageId]
					},
					_saveBackup: true
				}
			});

			this.disableEditMode();
		};

		(new popupService("modal", popupTemplates.PlaylistImportancePrimary(OnSubmit, () => this.disableEditMode()))).Load();
	};

	Importance(state, pageId) {
		let artistId = undefined;

		const OnSubmit = (popup) => {
			const year = Number(popup.querySelector("#year input").value);
			const season = popup.querySelector("#season input").value;
			const title = popup.querySelector("#r-title input").value;
			const replay = popup.querySelector("#replay input").checked;
			const forArtist = popup.querySelector("#artist input").checked;
			const useTitle = popup.querySelector("#use-title input").checked;

			let data = undefined;

			if      (useTitle) data = {id: "CR_" + title, related: [pageId]};
			else if (artistId) data = {id: artistId, related: [pageId]};
			else if (!forArtist) {
				data = {
					id: `${year}-${season}`,
					related: [pageId]
				};

				if (replay) data["replay"] = pageId;
			};


			if (artistId || !forArtist) {
				ext.DispatchFunctionToEW({
					func: "storage",
					storageFunc: "importance",
					data: {
						data: data,
						_saveBackup: true
					}
				});

				this.disableEditMode();

				return;
			};

			// FOR ARTIST:
			const statusElem = popup.querySelector("#status label");

			const isAlbum = ext.BrowsePageTypes.isAnyAlbum(ext.GetBrowsePageTypeFromBrowseId(pageId));
			if (!isAlbum) {
				statusElem.textContent = "This page is not of album type.";

				console.error("PAGE TYPE IS NOT ARTIST");
				return;
			};

			ext.DispatchFunctionToEW({
				func: "storage",
				storageFunc: "get-populated",
				id: pageId
			}).then(v => {
				const thisData = v.storage;
				
				if (!thisData) {
					statusElem.textContent = "Could not find data for album " + pageId;
					return;
				};

				const artist = (thisData.artists || [])[0];

				if (!artist) {
					statusElem.textContent = "Could not find artist data for album " + pageId;
					return;
				};

				const artistName = artist.name;
				artistId = (thisData.private && artist.privateCounterpart) ? artist.privateCounterpart : artist.id;

				statusElem.textContent = "Please confirm for artist name: " + artistName + " (id: " + artistId + ")."
			});
			
		};

		(new popupService("modal", popupTemplates.PlaylistImportance(OnSubmit, () => this.disableEditMode()))).Load();
	};

	Archive(state, pageId) {
		const Confirm = async (popup) => {
			uploadLabel.textContent = "Loading files...";
			popup.querySelector("#confirm")?.remove();

			const files = [];

			for (const f of fileUpload.files) {
				files.push({
					name: f.name,
					type: f.type,
					bytes: Array.from(new Uint8Array(await f.arrayBuffer()))
				})
			};

			fileUpload.remove();
			uploadLabel.textContent = (files.length === 0) ? "" : "Files loaded, uploading to server...";

			ext.DispatchFunctionToEW({
				func: "storage",
				storageFunc: "start-archive",
				id: pageId,
				files
			}, false).then(v => {
				const followupId = v.storage.progress_tracking_id;
				const textElem = popup.querySelector(".c-popup-text-block-scroll label");

				let prevBackedUp = false;
				let clearNext = false;

				const interval = setInterval(() => {
					if (prevBackedUp) return;
					prevBackedUp = true;

					if (clearNext) {
						ext.DispatchFunctionToEW({
							func: "storage",
							storageFunc: "archive-usage"
						}).then(v => {
							textElem.textContent += `\r\nUsed ${v.storage.usedMB}MB / ${v.storage.totalMB}MB (${v.storage.usedPERC}%)`
						});

						clearInterval(interval);
						return;
					};

					ext.DispatchFunctionToEW({
						func: "storage",
						storageFunc: "check-archive",
						trackerId: followupId
					}).then(v => {
						if (v.code === 200) {
							clearNext = true;
							textElem.textContent += "\r\n" + v.storage;

						} else textElem.textContent = v.storage;

						prevBackedUp = false;
					});
					
				}, 1000);

			});
		};

		const popupCls = new popupService("modal", popupTemplates.ArchiveProcess(Confirm, () => this.disableEditMode()));
		popupCls.Load();

		const fileUpload = popupCls.contents.querySelector("#file-upload input");
		const uploadLabel = popupCls.contents.querySelector("#file-upload label");
		fileUpload.addEventListener("change", () => {
			Confirm(popupCls.contents);
		});
	};

















	buttons = [
		{
			type: "importance-primary", // "type" IS THE ID!
			icon: "note",
			text: "Define Playlist as Season Primary",
			onclick: this.ImportancePrimary
		},
		{
			type: "importance", // "type" IS THE ID!
			icon: "note",
			text: "Define as Related",
			onclick: this.Importance
		},
		{
			type: "archive",
			icon: "note",
			text: "Archive Playlist",
			onclick: this.Archive
		}
	];
};