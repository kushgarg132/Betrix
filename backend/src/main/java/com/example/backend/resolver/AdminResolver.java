package com.example.backend.resolver;

import com.example.backend.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.graphql.data.method.annotation.QueryMapping;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;

@Controller
@RequiredArgsConstructor
public class AdminResolver {

    private final AdminService admin;

    @QueryMapping
    @PreAuthorize("hasRole('ADMIN')")
    public AdminService.Overview adminOverview() {
        return admin.overview();
    }
}
