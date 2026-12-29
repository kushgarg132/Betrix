package com.example.backend.entity;

import com.example.backend.model.ClubMember;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** A group of friends that plays together: its members and the link that lets others join. */
@Data
@Document(collection = "clubs")
public class Club {
    @Id
    private String id;
    private String name;
    @Indexed(unique = true)
    private String joinCode;
    private String ownerUsername;
    private List<ClubMember> members = new ArrayList<>();

    public Optional<ClubMember> member(String username) {
        return members.stream().filter(m -> m.getUsername().equals(username)).findFirst();
    }
}
