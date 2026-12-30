export namespace main {
	
	export class LibraryItem {
	    id: string;
	    title: string;
	    channel: string;
	    duration: number;
	    fileName: string;
	    thumbName: string;
	    category: string;
	    favorite: boolean;
	    watched: boolean;
	    lastPosition: number;
	    fileSize: number;
	    addedAt: string;
	    videoUrl: string;
	    thumbUrl: string;
	
	    static createFrom(source: any = {}) {
	        return new LibraryItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.title = source["title"];
	        this.channel = source["channel"];
	        this.duration = source["duration"];
	        this.fileName = source["fileName"];
	        this.thumbName = source["thumbName"];
	        this.category = source["category"];
	        this.favorite = source["favorite"];
	        this.watched = source["watched"];
	        this.lastPosition = source["lastPosition"];
	        this.fileSize = source["fileSize"];
	        this.addedAt = source["addedAt"];
	        this.videoUrl = source["videoUrl"];
	        this.thumbUrl = source["thumbUrl"];
	    }
	}
	export class LibraryState {
	    items: LibraryItem[];
	    totalBytes: number;
	    libraryDir: string;
	    engineReady: boolean;
	
	    static createFrom(source: any = {}) {
	        return new LibraryState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.items = this.convertValues(source["items"], LibraryItem);
	        this.totalBytes = source["totalBytes"];
	        this.libraryDir = source["libraryDir"];
	        this.engineReady = source["engineReady"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

