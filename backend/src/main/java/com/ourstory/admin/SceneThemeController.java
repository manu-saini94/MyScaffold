package com.ourstory.admin;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(SceneThemeController.PATH)
class SceneThemeController extends SceneController {

    static final String PATH = "/api/admin/themes";

    SceneThemeController(SceneService scenes) {
        super(scenes, SceneKind.THEME, PATH);
    }
}
