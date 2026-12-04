package com.ourstory.admin;

import com.ourstory.admin.ConfigTransferDtos.ConfigBundle;
import com.ourstory.admin.ConfigTransferDtos.ImportReport;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Download and upload of the admin's scene config (ADMIN only, CSRF-checked: /api/admin/**). */
@RestController
@RequestMapping("/api/admin/config")
class ConfigTransferController {

    private final ConfigTransferService transfer;

    ConfigTransferController(ConfigTransferService transfer) {
        this.transfer = transfer;
    }

    @GetMapping("/export")
    ResponseEntity<ConfigBundle> export() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ourstory-config.json\"")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(transfer.export());
    }

    @PostMapping("/import")
    ImportReport importConfig(@Valid @RequestBody ConfigBundle bundle,
            @RequestParam(defaultValue = "false") boolean dryRun) {
        return transfer.importBundle(bundle, dryRun);
    }
}
