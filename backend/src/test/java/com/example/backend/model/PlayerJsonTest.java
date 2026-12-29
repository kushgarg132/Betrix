package com.example.backend.model;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertTrue;

/** Live updates carry players as plain JSON; the flags must have the names the GraphQL schema (and the UI) uses. */
class PlayerJsonTest {

    @Test
    void flagsKeepTheirSchemaNames() {
        Player p = new Player("Bot", "bot-1", 0);
        p.setBot(true);
        p.setSittingOut(true);

        JsonNode json = new ObjectMapper().valueToTree(p);

        for (String flag : new String[] {"isBot", "isActive", "isSittingOut", "isAllIn"}) {
            assertTrue(json.path(flag).asBoolean(), flag + " missing in " + json);
        }
    }
}
