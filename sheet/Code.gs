// Google Apps Script for the add-on's 📊 Sheet button: paste it into
// Extensions → Apps Script of your sheet and deploy it as a web app.
// Each post updates the rows of one account, keeping the other accounts' rows and the order of all rows.

// Asks Google for access to this one spreadsheet only, not all of your files
/** @OnlyCurrentDoc */

const SHEET = "Bases";
// The data starts at column Y, with its header in row 2: columns A to X are free for your own formulas
const FIRST_COLUMN = 25;
const HEADER_ROW = 2;
const FIRST_ROW = HEADER_ROW + 1;
const COLUMNS = [
    ["account", "Account"],
    ["base", "Base"],
    ["faction", "Faction"],
    ["level", "Level"],
    ["basePercent", "Base %"],
    ["daysToBase", "Days to max base"],
    ["hourly", "Power / hour"],
    ["stored", "Power stored"],
    ["max", "Power max"],
    ["powerPercent", "Power %"],
    ["daysToFull", "Days to full"],
    ["defense", "Defense"],
    ["defensePercent", "Defense %"],
    ["daysToDefense", "Days to max defense"],
    ["offense", "Offense"],
    ["armyPercent", "Army %"],
    ["daysToTarget", "Days to target"],
    ["baseNeeded", "Base power needed"],
    ["defenseNeeded", "Defense power needed"],
    ["armyNeeded", "Army power needed"],
    ["updated", "Updated"],
];

function doPost( e ) {
    const { account, rows } = JSON.parse( e.postData.contents );
    const lock = LockService.getScriptLock();

    lock.waitLock( 30000 );

    try {
        const book = SpreadsheetApp.getActive();
        const sheet = book.getSheetByName( SHEET ) ?? book.insertSheet( SHEET );
        const width = COLUMNS.length;
        const last = sheet.getLastRow();
        const old = last >= FIRST_ROW ? sheet.getRange( FIRST_ROW, FIRST_COLUMN, last - HEADER_ROW, width ).getValues() : [];
        const updated = new Date();
        const values = { account, updated };
        const fresh = new Map( rows.map( row => [row.base, COLUMNS.map( ( [key] ) => values[key] ?? row[key] ?? "" )] ) );
        // Bases stay in their rows, new ones go at the bottom and gone ones are dropped
        const kept = old
            .filter( row => row[0] !== "" )
            .flatMap( row => {
                if ( row[0] !== account ) return [row];

                const update = fresh.get( row[1] );
                fresh.delete( row[1] );
                return update ? [update] : [];
            } );
        const all = kept.concat( [...fresh.values()] );

        sheet.getRange( HEADER_ROW, FIRST_COLUMN, 1, width ).setValues( [COLUMNS.map( ( [, label] ) => label )] );
        if ( old.length ) sheet.getRange( FIRST_ROW, FIRST_COLUMN, old.length, width ).clearContent();
        if ( all.length ) sheet.getRange( FIRST_ROW, FIRST_COLUMN, all.length, width ).setValues( all );

        return ContentService
            .createTextOutput( JSON.stringify( { count: rows.length } ) )
            .setMimeType( ContentService.MimeType.JSON );
    }

    finally {
        lock.releaseLock();
    }
}
