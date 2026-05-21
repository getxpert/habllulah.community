import { Injectable } from '@angular/core';
import * as alasql from 'alasql';
import * as XLSX from 'xlsx';
import * as sql from 'sql';
@Injectable({
  providedIn: 'root',
})
export class AlaSQLDB {
  tables = [
    { name: 'Juz', file: 'juz.csv' },
    { name: 'Surah', file: 'surah.csv' },
    { name: 'Ayat', file: 'ayah.csv' },
    { name: 'Words', file: 'words.csv' },
    { name: 'Muqattaat', file: 'muqattaat.csv' }
  ];
  constructor() {
    // Required: let AlaSQL use SheetJS for Excel parsing
    // This allows the XLSX() target to function in the browser.
    console.log('AlaSQLDB constructor');
    // (window as any).XLSX = XLSX;   // ✅ REQUIRED
    (alasql as any).utils.isBrowserify = false;
    // (alasql as any).utils.global.XLSX = XLSX;
    /*
        (alasql as any).promise('CREATE TABLE cities (city string, pop number)');
    
        (alasql as any).promise("INSERT INTO cities VALUES ('Paris',2249975),('Berlin',3517424),('Madrid',3041579)");
    
        /* execute query * /
        var res = (alasql as any).promise('SELECT * FROM cities WHERE pop < 3500000 ORDER BY pop DESC');
    
        res.then((data: any) => console.log(data));
        console.log('AlaSQLDB constructor');
        var res2 = (alasql as any).promise(['ATTACH SQLITE DATABASE AlQuranDB("data/AlQuranDB.db")'
          , 'USE AlQuranDB'
          , 'SELECT * FROM juz'
        ]);
        res2.then((data: any) => console.log(data));
    */
    // this.initialise();

  }
  private readonly EXCEL_URL = 'data/QuranDB.xlsx';
  private readonly BASE = 'data';
  async initialise(): Promise<void> {
    console.log('AlaSQLDB initialise');
    const tables = [
      { name: 'Juz', file: 'juz.csv' },
      { name: 'Surah', file: 'surah.csv' },
      { name: 'Ayat', file: 'ayah.csv' },
      { name: 'Words', file: 'words.csv' },
      { name: 'Muqattaat', file: 'muqattaat.csv' }
    ];

    for (const t of tables) {
      await this.loadCsvAsTable(t.name, t.file);
    }

    await this.createIndexes();
  }
  /**
  * Load a single CSV file into AlaSQL
  */
  private async loadCsvAsTable(
    tableName: string,
    fileName: string
  ): Promise<void> {
    console.log(`Loading sheet ${tableName}`);
    const query = `SELECT * INTO ${tableName} FROM CSV("${this.BASE}/${fileName}",{headers: true,separator: ",",ignoreEmptyLines: true})`
    console.log(query);
    await (alasql as any).promise(query);
    /*
    await (alasql as any).promi se(`
      SELECT *
      INTO ${tableName}
      FROM CSV(
        "${this.BASE}/${fileName}",
        {
          headers: true,
          separator: ",",
          quote: '"',
          ignoreEmptyLines: true
        }
      )
    `);
    */
  }


  async initialiseExcel(): Promise<void> {
    console.log('AlaSQLDB initialise');
    const sheets = ['juz', 'surah', 'ayat', 'words', 'muqattaat'];

    for (const sheet of sheets) {
      console.log(`Loading sheet ${sheet}`);
      await (alasql as any).promise(`
        SELECT *
        INTO ${sheet}
        FROM XLSX(
          "${this.EXCEL_URL}",
          {
            sheetid: "${sheet}",
            headers: true,
            autoExt: false
          }
        )
      `);
      console.log(`Sheet ${sheet} loaded`);
    }

    // await this.createIndexes();
  }
  /*
       * Create relational indexes for joins
     */
  private async createIndexes(): Promise<void> {
    await (alasql as any).promise(`
      CREATE INDEX idx_surah_index ON surah([index]);
      CREATE INDEX idx_ayat_index ON ayat([index]);
      CREATE INDEX idx_ayat_surah ON ayat(surah);
      CREATE INDEX idx_words_juz ON words(juz);
      CREATE INDEX idx_words_ayah ON words(ayah_id);
      CREATE INDEX idx_muqattaat_surah ON muqattaat(surah);
    `);
  }

  //=Reading client provided Excel file -====================
  /**
   * 
   * Load an Excel file selected via <input type="file"> and
   * create SQL tables for each sheet.
   *
   * @param file - Excel file from file input
   */
  /*
  async loadWorkbook(file: File): Promise<void> {
    const data = await this.readFileAsArrayBuffer(file);

    // Create object URL for AlaSQL XLSX importer
    const blob = new Blob([data]);
    const url = URL.createObjectURL(blob);

    // Read each sheet by name
    const sheets = ['juz', 'surah', 'ayat', 'words', 'muqattaat'];
    for (const sheetName of sheets) {
      // Create and populate table
      await (alasql as any).promise(`
        SELECT * INTO ${sheetName}
        FROM XLSX(?, {sheetid: '${sheetName}', headers:true, autoExt:false})
      `, [url]);
    }

    // Create relational indexes (optional but good for joins)
    await this.createIndexes();
  }

  private async readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = e => reject(e);
      reader.readAsArrayBuffer(file);
    });
  }
*/
  //=============================
  /*
    private async createRelationships(): Promise<void> {
      /* Create indexes so joins benefit from relational hints * /
      await (alasql as any).promise(`
        CREATE INDEX idx_surah ON Surah(index);
        CREATE INDEX idx_ayat ON Ayat(index);
        CREATE INDEX idx_words_juz ON Words(juz);
        CREATE INDEX idx_words_ayat ON Words(ayah_id);
        CREATE INDEX idx_muq_surah ON Muqattaat(surah);
      `);
    }*/

  /**
   * Demo query: group 'Words' by 'POS' and count.
   */
  async queryDB(query: string): Promise<any[]> {
    const result = await (alasql as any).promise(query);
    return result;
  }
}
