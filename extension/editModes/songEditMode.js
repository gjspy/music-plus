export class SongEditMode extends baseEditMode {
	affectsBrowsePage = false;











	buttons = [
		{
			type: "note", // "type" IS THE ID!
			icon: "note",
			text: "Write Note",
			onclick: this.SkipSongs
		},
		{
			type: "tag",
			icon: "tag",
			text: "Edit Tags",
			onclick: this.HideSongs
		},
		{
			type: "rate", // "type" IS THE ID!
			icon: "star",
			text: "Rate",
			onclick: this.Importance
		},
		{
			type: "volume",
			icon: "playing",
			text: "Set Custom Volume",
			onclick: this.Archive
		},
		{
			type: "speed",
			icon: "speed",
			text: "Set Playback Speed",
			onclick: this.Archive
		},
		{
			type: "explicit",
			icon: "MUSIC_EXPLICIT_BADGE",
			text: "Set Explicit"
		},
		{ // change name, cover, single/ep/album!!, exact release date!!
			type: "details",
			icon: "pencil",
			text: "Edit Metadata",
			onclick: this.EditMetadata
		}
	];
};