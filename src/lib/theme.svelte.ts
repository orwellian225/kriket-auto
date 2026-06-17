import { browser } from '$app/environment';

export type Theme = 'light' | 'dark';

function read(): Theme {
	if (!browser) return 'light';
	const stored = localStorage.getItem('ka-theme') as Theme | null;
	if (stored) return stored;
	return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

class ThemeState {
	current = $state<Theme>(read());

	toggle() {
		this.set(this.current === 'dark' ? 'light' : 'dark');
	}

	set(theme: Theme) {
		this.current = theme;
		if (browser) {
			localStorage.setItem('ka-theme', theme);
			document.documentElement.setAttribute('data-theme', theme);
		}
	}
}

export const theme = new ThemeState();
