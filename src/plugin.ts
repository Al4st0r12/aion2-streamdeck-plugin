import streamDeck from "@elgato/streamdeck";
import { AbyssCorridorAction } from "./actions/abyss-corridor";
import { CharacterStatsAction } from "./actions/character-stats";
import { InvasionTimerAction, ShugoTimerAction } from "./actions/shugo-timer";

streamDeck.logger.setLevel("info");
streamDeck.actions.registerAction(new CharacterStatsAction());
streamDeck.actions.registerAction(new ShugoTimerAction());
streamDeck.actions.registerAction(new InvasionTimerAction());
streamDeck.actions.registerAction(new AbyssCorridorAction());
streamDeck.connect();
