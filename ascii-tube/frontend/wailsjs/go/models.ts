export namespace main {
	
	export class DepStatus {
	    ytDlp: string;
	    ffmpeg: string;
	    ready: boolean;
	    error?: string;
	
	    static createFrom(source: any = {}) {
	        return new DepStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ytDlp = source["ytDlp"];
	        this.ffmpeg = source["ffmpeg"];
	        this.ready = source["ready"];
	        this.error = source["error"];
	    }
	}
	export class VideoInfo {
	    id: string;
	    title: string;
	    uploader: string;
	    duration: number;
	    streamUrl: string;
	
	    static createFrom(source: any = {}) {
	        return new VideoInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.title = source["title"];
	        this.uploader = source["uploader"];
	        this.duration = source["duration"];
	        this.streamUrl = source["streamUrl"];
	    }
	}

}

