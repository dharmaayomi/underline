/* Web Speech API wrapper (Chrome, Edge, Safari, Android). Needs HTTPS or localhost. */

type RecognitionLike = {
	lang: string;
	interimResults: boolean;
	continuous: boolean;
	maxAlternatives: number;
	start(): void;
	stop(): void;
	onresult: ((e: any) => void) | null; // eslint-disable-line @typescript-eslint/no-explicit-any
	onerror: ((e: any) => void) | null; // eslint-disable-line @typescript-eslint/no-explicit-any
	onend: (() => void) | null;
};

export function speechSupported(): boolean {
	if (typeof window === 'undefined') return false;
	return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

export function speak(text: string, lang = 'en-US') {
	if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
	window.speechSynthesis.cancel();
	const u = new SpeechSynthesisUtterance(text);
	u.lang = lang;
	u.rate = 0.92;
	window.speechSynthesis.speak(u);
}

export class Listener {
	listening = $state(false);
	interim = $state('');
	error = $state<string | null>(null);
	#rec: RecognitionLike | null = null;
	#onFinal: (text: string) => void;
	#onInterim: ((text: string) => void) | undefined;

	constructor(opts: { onFinal: (text: string) => void; onInterim?: (text: string) => void }) {
		this.#onFinal = opts.onFinal;
		this.#onInterim = opts.onInterim;
	}

	start(lang = 'en-US') {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const w = window as any;
		const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
		if (!Ctor) {
			this.error = 'Voice input is not supported in this browser';
			return;
		}
		this.stop();
		const rec: RecognitionLike = new Ctor();
		rec.lang = lang;
		rec.interimResults = true;
		rec.continuous = false;
		rec.maxAlternatives = 1;
		rec.onresult = (e) => {
			let fin = '';
			let int = '';
			for (let i = e.resultIndex; i < e.results.length; i++) {
				const r = e.results[i];
				if (r.isFinal) fin += r[0].transcript;
				else int += r[0].transcript;
			}
			if (int) {
				this.interim = int;
				this.#onInterim?.(int);
			}
			if (fin) {
				this.interim = '';
				this.#onFinal(fin.trim());
			}
		};
		rec.onerror = (e) => {
			this.error = e.error === 'not-allowed' ? 'Microphone permission denied' : e.error === 'no-speech' ? 'Didn’t catch that, try again' : `Mic error: ${e.error}`;
			this.listening = false;
		};
		rec.onend = () => {
			this.listening = false;
		};
		this.#rec = rec;
		this.error = null;
		this.listening = true;
		rec.start();
	}

	stop() {
		this.#rec?.stop();
		this.#rec = null;
		this.listening = false;
	}

	toggle(lang?: string) {
		if (this.listening) this.stop();
		else this.start(lang);
	}
}
