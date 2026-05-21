export class colourPalettes {
    public static readonly colours = [
        "#2C3E50", //Midnight Blue
        "#1ABC9C", //Turquoise
        "#3498DB", //Peter River
        "#9B59B6", //Amethyst
        "#F1C40F", //Sunflower
        "#E74C3C", //Alizarin
        "#95A5A6", //Concrete
        "#2ECC71", //Emerald
        "#E67E22", //Carrot
        //  "#ECF0F1", //Clouds
        //  "#BDC3C7", //Silver
        "#16A085", //GreenSea
        "#2980B9", //Belize Hole
        "#8E44AD", //Wisteria
        "#F39C12", //Orange
        "#C0392B", //Pomegranate
        "#7F8C8D", //Asbestos
        "#27AE60", //Nephritis
        "#D35400", //Pumpkin
        "#34495E", //Wetasphalt
    ];
    public static codeToColorMap(code: string, category: string): number {
        if (category == "POS") {
            switch (code) {
                case "NOUN":
                    return 1;
                case "VERB":
                    return 2;
                case "PARTICLE":
                    return 3;
                case "ADJECTIVE": // Just in case
                    return 4;
                case "PRONOUN":
                    return 5;
                case "RELATIVE": // Just in case
                    return 6;
                case "ADVERB":
                    return 10;
                case "ADJ":
                    return 9;
                case "INL": // Quranic initials
                    return 11;
            }
            return 1;
        }
        if (category == "ROOT") {
            return 1;
        }
        return 0;
    }

    // Mirrors the exact hashing logic from pixel-map.ts to ensure identical colors
    public static getStringColor(str: string): string {
        let h = 0;
        for (let i = 0; i < str.length; i++) {
            h = (h << 5) - h + str.charCodeAt(i);
            h |= 0;
        }
        const index = Math.abs(h) % this.colours.length;
        return this.colours[index];
    }
}