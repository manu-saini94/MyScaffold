package com.ourstory.admin;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(SceneLayoutController.PATH)
class SceneLayoutController extends SceneController {

    static final String PATH = "/api/admin/layouts";

    SceneLayoutController(SceneService scenes) {
        super(scenes, SceneKind.LAYOUT, PATH);
    }
}
