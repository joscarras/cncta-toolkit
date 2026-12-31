import * as Tools from "/addon/tools.ts";
import type { Api, City } from "/addon/api.ts";
import { perfect } from "/addon/perfect.ts";

type Faction = keyof typeof perfect;
type Placement = "defense" | "offense";

// The resources to reach a level; level 1 is the cost to place it
type Costs = ( level: number ) => { Type: number, Count: number }[] | null;

const storage = "cncta_tools_sheet_url";
const maxLevel = 65;
const factions: Record<number, Faction> = { 1: "GDI", 2: "NOD" };

function fail( message: string ): never {
    throw new Error( message );
}

// Power spent to bring something from nothing to this level
function spent( api: Api, costs: Costs, level: number ) {
    const { Power } = api.info.types.Resource;
    let sum = 0;

    for ( let current = 1; current <= level; current += 1 ) {
        sum += costs( current )?.find( ( { Type } ) => Type === Power )?.Count ?? 0;
    }

    return sum;
}

function unitCosts( api: Api, data: unknown ): Costs {
    return level => api.util.GetUnitLevelResourceRequirements_Obj( level, data );
}

function buildingCosts( api: Api, data: unknown ): Costs {
    return level => api.util.GetTechLevelResourceRequirements_Obj( level, data );
}

function unitData( api: Api, name: string ) {
    const resources = api.client.Res.ResMain.GetInstance();

    for ( const [id, unit] of Object.entries( api.game.units ) as [string, { n: string }][] ) {
        if ( unit.n === name ) return resources.GetUnit_Obj( parseInt( id, 10 ) );
    }

    return fail( `Unit "${ name }" not found` );
}

function target( api: Api, faction: Faction, placement: Placement ) {
    let sum = 0;

    for ( const [name, count] of Object.entries( perfect[faction][placement] ) ) {
        sum += spent( api, unitCosts( api, unitData( api, name ) ), maxLevel ) * count;
    }

    return sum;
}

function current( api: Api, city: City, placement: Placement ) {
    const { defenseId, offenseId } = api.info.keys;
    const units = city.get_CityUnitsData()[placement === "defense" ? defenseId : offenseId].d;
    let sum = 0;

    for ( const unit of Object.values( units ) as any[] ) {
        sum += spent( api, unitCosts( api, unit.get_UnitGameData_Obj() ), unit.get_CurrentLevel() );
    }

    return sum;
}

// The base's own buildings, each measured up to the max level
function buildings( api: Api, city: City ) {
    const result = { spent: 0, target: 0 };

    for ( const building of Object.values( city.get_Buildings().d ) as any[] ) {
        const costs = buildingCosts( api, building.get_TechGameData_Obj() );

        result.spent += spent( api, costs, building.get_CurrentLevel() );
        result.target += spent( api, costs, maxLevel );
    }

    return result;
}

function days( needed: number, daily: number ) {
    return daily > 0 ? Math.round( Math.max( 0, needed ) / daily * 10 ) / 10 : null;
}

function row( api: Api, city: City, targets: Record<Faction, Record<Placement, number>> ) {
    const { Power } = api.info.types.Resource;
    const faction = factions[city.get_CityFaction()] ?? fail( `Unknown faction of ${ city.get_Name() }` );
    const hourly = city.GetResourceGrowPerHour( Power, false, false )
        + city.GetResourceBonusGrowPerHour( Power )
        + api.info.bonus.power;
    const daily = hourly * 24;
    const stored = city.GetResourceCount( Power );
    const max = city.GetResourceMaxStorage( Power );
    const defense = { spent: current( api, city, "defense" ), target: targets[faction].defense };
    const army = { spent: current( api, city, "offense" ), target: targets[faction].offense };
    const base = buildings( api, city );
    const total = {
        spent: base.spent + defense.spent + army.spent,
        target: base.target + defense.target + army.target,
    };
    const defenseNeeded = Math.max( 0, defense.target - defense.spent );
    const armyNeeded = Math.max( 0, army.target - army.spent );
    const baseNeeded = Math.max( 0, total.target - total.spent );

    return {
        base: city.get_Name(),
        faction,
        level: city.get_LvlBase(),
        basePercent: total.spent / total.target,
        daysToBase: days( baseNeeded - stored, daily ),
        hourly: Math.round( hourly ),
        stored: Math.round( stored ),
        max: Math.round( max ),
        powerPercent: max > 0 ? stored / max : null,
        daysToFull: days( max - stored, daily ),
        defense: city.get_LvlDefense(),
        defensePercent: defense.spent / defense.target,
        daysToDefense: days( defenseNeeded - stored, daily ),
        offense: city.get_LvlOffense(),
        armyPercent: army.spent / army.target,
        daysToTarget: days( defenseNeeded + armyNeeded - stored, daily ),
        baseNeeded: Math.round( baseNeeded ),
        defenseNeeded: Math.round( defenseNeeded ),
        armyNeeded: Math.round( armyNeeded ),
    };
}

export function rows( api: Api ) {
    const targets = {
        GDI: { defense: target( api, "GDI", "defense" ), offense: target( api, "GDI", "offense" ) },
        NOD: { defense: target( api, "NOD", "defense" ), offense: target( api, "NOD", "offense" ) },
    };

    return api.allCities.map( city => row( api, city, targets ) );
}

async function getUrl( ask: boolean ) {
    const stored = await Tools.get<string>( storage, "" );

    if ( stored && !ask ) return stored;

    const url = prompt( "Paste your Google Sheet web app URL", stored )?.trim();

    if ( !url ) return fail( "No sheet URL" );

    await Tools.set( { [storage]: url } );
    return url;
}

// Sends this account's bases; shift-click asks for the sheet URL again
export async function update( api: Api, ask = false ) {
    // Read now: the game fills in the name after the add-on starts
    const account = api.player.get_Name() || fail( "The player name has not loaded yet" );
    const url = await getUrl( ask );
    const body = JSON.stringify( { account, rows: rows( api ) } );

    return Tools.post<{ count: number }>( url, body );
}
